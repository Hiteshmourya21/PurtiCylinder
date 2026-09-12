import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { CylinderMovementType } from '../../common/enums/ledger.enum';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { LedgerService } from '../ledger/ledger.service';
import { Order, OrderDocument } from './schemas/order.schema';
import { CylinderTransaction, CylinderTransactionDocument } from './schemas/cylinder-transaction.schema';
import { PlaceOrderDto } from './dto/place-order.dto';
import { DeliverOrderDto } from './dto/deliver-order.dto';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(CylinderTransaction.name)
    private readonly cylinderTransactionModel: Model<CylinderTransactionDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
    private readonly warehousesService: WarehousesService,
    private readonly ledgerService: LedgerService,
  ) {}

  private async resolvePrice(agencyId: string, consumerId: string, cylinderType: string): Promise<number> {
    const [agency, consumer] = await Promise.all([
      this.agenciesService.findByIdOrThrow(agencyId),
      this.usersService.findByIdOrThrow(consumerId),
    ]);
    const overrideValue = consumer.cylinderPrices?.[cylinderType];
    if (overrideValue != null) return overrideValue;
    return agency.config?.defaultCylinderPrices?.[cylinderType] ?? 0;
  }

  async placeOrder(agencyId: string, consumerId: string, dto: PlaceOrderDto) {
    // Enforced here (not just in the controller) so this can never regress
    // into a cross-tenant hole regardless of who calls it.
    await this.usersService.findByIdScopedOrThrow(consumerId, agencyId);

    const warehouse = dto.warehouseId
      ? await this.warehousesService.findByIdScopedOrThrow(dto.warehouseId, agencyId)
      : await this.warehousesService.getDefaultWarehouse(agencyId);
    if (!warehouse) {
      throw new ConflictAppException('NO_WAREHOUSE_CONFIGURED', 'This agency has no warehouse set up yet.');
    }

    let totalAmount = 0;
    for (const [type, qty] of Object.entries(dto.quantity)) {
      const price = await this.resolvePrice(agencyId, consumerId, type);
      totalAmount += price * qty;
    }

    const order = await this.orderModel.create({
      agency: agencyId,
      consumer: consumerId,
      sourceWarehouse: warehouse._id,
      quantity: dto.quantity,
      originQuantity: dto.quantity,
      totalAmount,
      amountRemaining: totalAmount,
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
    });
    return order;
  }

  async listForUser(agencyId: string, user: AuthenticatedUser) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (user.role === Role.CONSUMER) filter.consumer = user.userId;
    if (user.role === Role.DELIVERY_AGENT) filter.deliveryAgent = user.userId;
    return this.orderModel.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    return order;
  }

  async assignDeliveryAgent(agencyId: string, orderId: string, deliveryAgentId: string) {
    await this.usersService.findByIdScopedOrThrow(deliveryAgentId, agencyId);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictAppException('ORDER_NOT_PENDING', 'Only pending orders can be assigned.');
    }
    order.deliveryAgent = new Types.ObjectId(deliveryAgentId);
    order.status = OrderStatus.ASSIGNED;
    await order.save();
    return order;
  }

  async markPickedUp(agencyId: string, orderId: string, deliveryAgentUserId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.deliveryAgent || order.deliveryAgent.toString() !== deliveryAgentUserId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (order.status !== OrderStatus.ASSIGNED) {
      throw new ConflictAppException('ORDER_NOT_ASSIGNED', 'Order must be in "assigned" status to pick up.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const negatedOrigin = Object.fromEntries(
          Object.entries(order.originQuantity).map(([k, v]) => [k, -v]),
        );
        await this.warehousesService.adjustStock(
          order.sourceWarehouse,
          agencyId,
          { filled: negatedOrigin },
          session,
        );

        const agentModel = this.usersService.getModel();
        const agent = await agentModel.findById(deliveryAgentUserId).session(session);
        for (const [type, qty] of Object.entries(order.originQuantity)) {
          agent!.filledInventory[type] = (agent!.filledInventory[type] ?? 0) + qty;
        }
        agent!.markModified('filledInventory');
        await agent!.save({ session });
        order.status = OrderStatus.PICKED_UP;
        await order.save({ session });
      });
    } finally {
      await session.endSession();
    }
    return order;
  }

  async markInTransit(agencyId: string, orderId: string, deliveryAgentUserId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.deliveryAgent || order.deliveryAgent.toString() !== deliveryAgentUserId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (order.status !== OrderStatus.PICKED_UP) {
      throw new ConflictAppException('ORDER_NOT_PICKED_UP', 'Order must be picked up before transit.');
    }
    order.status = OrderStatus.IN_TRANSIT;
    await order.save();
    return order;
  }

  async deliver(agencyId: string, orderId: string, deliveryAgentUserId: string, dto: DeliverOrderDto) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.deliveryAgent || order.deliveryAgent.toString() !== deliveryAgentUserId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (
      ![OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY].includes(order.status)
    ) {
      throw new ConflictAppException('ORDER_NOT_DELIVERABLE', 'Order is not in a deliverable state.');
    }

    for (const [type, qty] of Object.entries(dto.deliveredQuantity)) {
      const remaining = order.quantity[type] ?? 0;
      if (qty > remaining) {
        throw new ConflictAppException(
          'DELIVERED_EXCEEDS_REMAINING',
          `Delivered quantity for ${type} exceeds what's remaining.`,
        );
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const agentModel = this.usersService.getModel();
        const agent = await agentModel.findById(deliveryAgentUserId).session(session);
        const consumer = await agentModel.findById(order.consumer).session(session);

        for (const [type, qty] of Object.entries(dto.deliveredQuantity)) {
          agent!.filledInventory[type] = (agent!.filledInventory[type] ?? 0) - qty;
          consumer!.filledInventory[type] = (consumer!.filledInventory[type] ?? 0) + qty;
          order.quantity[type] = (order.quantity[type] ?? 0) - qty;
        }
        for (const [type, qty] of Object.entries(dto.collectedEmpties ?? {})) {
          agent!.emptyInventory[type] = (agent!.emptyInventory[type] ?? 0) + qty;
        }
        agent!.markModified('filledInventory');
        agent!.markModified('emptyInventory');
        consumer!.markModified('filledInventory');
        order.markModified('quantity');
        await agent!.save({ session });
        await consumer!.save({ session });

        await this.cylinderTransactionModel.create(
          [
            {
              agency: agencyId,
              order: order._id,
              type: CylinderMovementType.DROP,
              from: deliveryAgentUserId,
              to: order.consumer,
              cylinders: dto.deliveredQuantity,
            },
          ],
          { session },
        );
        if (dto.collectedEmpties && Object.keys(dto.collectedEmpties).length > 0) {
          await this.cylinderTransactionModel.create(
            [
              {
                agency: agencyId,
                order: order._id,
                type: CylinderMovementType.PICKUP,
                from: order.consumer,
                to: deliveryAgentUserId,
                cylinders: dto.collectedEmpties,
              },
            ],
            { session },
          );
        }

        if (dto.payment) {
          order.paymentHistory.push({
            amount: dto.payment.amount,
            method: dto.payment.method,
            receiptNumber: dto.payment.receiptNumber,
            collectedAt: new Date(),
          });
          order.amountCollected += dto.payment.amount;
          order.amountRemaining = Math.max(0, order.totalAmount - order.amountCollected);
          order.paymentStatus =
            order.amountRemaining === 0
              ? PaymentStatus.PAID
              : order.amountCollected > 0
                ? PaymentStatus.PARTIAL_PAID
                : PaymentStatus.UNPAID;
        }

        const fullyDelivered = Object.values(order.quantity).every((v) => v === 0);
        order.status = fullyDelivered ? OrderStatus.DELIVERED : OrderStatus.PARTIAL_DELIVERY;
        order.isDone = fullyDelivered;
        await order.save({ session });

        if (dto.payment?.method === PaymentMethod.CREDIT) {
          // Must join this transaction's session, not start its own — two
          // sessions writing the same customer document at once deadlocks.
          await this.ledgerService.chargeOrderToCredit(
            {
              agencyId,
              customerId: order.consumer.toString(),
              amount: dto.payment.amount,
              orderId: order._id.toString(),
              createdBy: deliveryAgentUserId,
            },
            session,
          );
        }
      });
    } finally {
      await session.endSession();
    }
    return order;
  }

  async cancel(agencyId: string, orderId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.status === OrderStatus.DELIVERED || order.status === OrderStatus.CANCELLED) {
      throw new ConflictAppException('ORDER_ALREADY_CLOSED', 'This order is already closed.');
    }

    const stockWasTaken = [
      OrderStatus.PICKED_UP,
      OrderStatus.IN_TRANSIT,
      OrderStatus.PARTIAL_DELIVERY,
    ].includes(order.status);
    if (stockWasTaken && order.deliveryAgent) {
      const session = await this.connection.startSession();
      try {
        await session.withTransaction(async () => {
          const remaining = { ...order.quantity };
          await this.warehousesService.adjustStock(
            order.sourceWarehouse,
            agencyId,
            { filled: remaining },
            session,
          );
          const agentModel = this.usersService.getModel();
          const agent = await agentModel.findById(order.deliveryAgent).session(session);
          for (const [type, qty] of Object.entries(order.quantity)) {
            agent!.filledInventory[type] = (agent!.filledInventory[type] ?? 0) - qty;
          }
          agent!.markModified('filledInventory');
          await agent!.save({ session });
          order.status = OrderStatus.CANCELLED;
          await order.save({ session });
        });
      } finally {
        await session.endSession();
      }
    } else {
      order.status = OrderStatus.CANCELLED;
      await order.save();
    }
    return order;
  }
}
