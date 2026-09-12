import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { ConflictAppException, NotFoundAppException, ForbiddenAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { CylinderMovementType, FactoryMovementType } from '../../common/enums/ledger.enum';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { LedgerService } from '../ledger/ledger.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { Order, OrderDocument } from './schemas/order.schema';
import { CylinderTransaction, CylinderTransactionDocument } from './schemas/cylinder-transaction.schema';
import { OrderEvent, OrderEventDocument, OrderEventType } from './schemas/order-event.schema';
import { PlaceOrderDto } from './dto/place-order.dto';
import { DeliverOrderDto } from './dto/deliver-order.dto';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

export interface OrderListFilters {
  status?: string;
  paymentStatus?: string;
  deliveryAgent?: string;
  consumer?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(CylinderTransaction.name)
    private readonly cylinderTransactionModel: Model<CylinderTransactionDocument>,
    @InjectModel(OrderEvent.name) private readonly orderEventModel: Model<OrderEventDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
    private readonly warehousesService: WarehousesService,
    private readonly ledgerService: LedgerService,
    private readonly notificationsService: NotificationsService,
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

  private logEvent(
    params: {
      agencyId: string;
      orderId: Types.ObjectId | string;
      type: OrderEventType;
      actorId?: string | null;
      note?: string;
      metadata?: Record<string, unknown>;
    },
    session?: ClientSession,
  ) {
    return this.orderEventModel.create(
      [
        {
          agency: params.agencyId,
          order: params.orderId,
          type: params.type,
          actor: params.actorId ?? null,
          note: params.note,
          metadata: params.metadata ?? {},
        },
      ],
      { session },
    );
  }

  private async notifyAdmins(agencyId: string, input: Omit<Parameters<NotificationsService['create']>[0], 'agencyId' | 'recipientId'>) {
    const admins = await this.usersService.listByAgency(agencyId, Role.ADMIN);
    await this.notificationsService.createMany(
      admins.map((admin) => ({ ...input, agencyId, recipientId: admin._id.toString() })),
    );
  }

  async placeOrder(agencyId: string, consumerId: string, dto: PlaceOrderDto) {
    // Enforced here (not just in the controller) so this can never regress
    // into a cross-tenant hole regardless of who calls it.
    const consumer = await this.usersService.findByIdScopedOrThrow(consumerId, agencyId);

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

    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.CREATED,
      actorId: consumerId,
      note: 'Order placed',
    });

    await this.notifyAdmins(agencyId, {
      type: NotificationType.ORDER_PLACED,
      title: 'New order received',
      message: `${consumer.name} placed a new order for ${totalAmount.toFixed(0)}.`,
      relatedOrderId: order._id,
      relatedCustomerId: consumerId,
    });

    return order;
  }

  async listForUser(agencyId: string, user: AuthenticatedUser, filters: OrderListFilters = {}) {
    // Cast every ref field to a real ObjectId rather than leaving it a plain
    // string: Mongoose's find() auto-casts against the schema, but the
    // aggregation $match below (used for the search path) does raw BSON
    // comparison with no such casting, so a string id would never match the
    // ObjectId-typed field and silently return zero results.
    const filter: Record<string, unknown> = { agency: new Types.ObjectId(agencyId) };
    if (user.role === Role.CONSUMER) filter.consumer = new Types.ObjectId(user.userId as string);
    if (user.role === Role.DELIVERY_AGENT && filters.deliveryAgent !== 'unassigned') {
      filter.deliveryAgent = new Types.ObjectId(user.userId as string);
    }

    if (filters.status) filter.status = filters.status;
    if (filters.paymentStatus) filter.paymentStatus = filters.paymentStatus;
    if (filters.consumer && user.role !== Role.CONSUMER) filter.consumer = new Types.ObjectId(filters.consumer);
    if (filters.deliveryAgent && filters.deliveryAgent !== 'unassigned' && user.role === Role.ADMIN) {
      filter.deliveryAgent = new Types.ObjectId(filters.deliveryAgent);
    }
    if (filters.deliveryAgent === 'unassigned' && user.role === Role.ADMIN) {
      filter.deliveryAgent = null;
    }
    if (filters.from || filters.to) {
      const range: Record<string, Date> = {};
      if (filters.from) range.$gte = new Date(filters.from);
      if (filters.to) range.$lte = new Date(filters.to);
      filter.createdAt = range;
    }

    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);

    // Free-text search needs $lookup since it matches against the populated
    // consumer's name/phone (or the order's own id) — a plain find() can't
    // reach into a ref'd collection, so this path only runs when searching.
    if (filters.search?.trim()) {
      const re = new RegExp(filters.search.trim(), 'i');
      const isObjectId = Types.ObjectId.isValid(filters.search.trim());
      const pipeline: any[] = [
        { $match: filter },
        {
          $lookup: {
            from: 'users',
            localField: 'consumer',
            foreignField: '_id',
            // A bare $lookup pulls the *entire* foreign document — including
            // passwordHash, since `select: false` is a Mongoose query-builder
            // feature that raw aggregation pipelines never see. Project down
            // to the same fields the non-search path's .populate() exposes.
            pipeline: [{ $project: { name: 1, phone: 1 } }],
            as: 'consumer',
          },
        },
        { $unwind: '$consumer' },
        {
          $lookup: {
            from: 'users',
            localField: 'deliveryAgent',
            foreignField: '_id',
            pipeline: [{ $project: { name: 1, phone: 1 } }],
            as: 'deliveryAgent',
          },
        },
        { $unwind: { path: '$deliveryAgent', preserveNullAndEmptyArrays: true } },
        {
          $match: {
            $or: [
              { 'consumer.name': re },
              { 'consumer.phone': re },
              ...(isObjectId ? [{ _id: new Types.ObjectId(filters.search.trim()) }] : []),
            ],
          },
        },
        { $sort: { createdAt: -1 } },
      ];
      const [data, countResult] = await Promise.all([
        this.orderModel.aggregate([...pipeline, { $skip: (page - 1) * limit }, { $limit: limit }]),
        this.orderModel.aggregate([...pipeline, { $count: 'total' }]),
      ]);
      return { data, total: countResult[0]?.total ?? 0, page, limit };
    }

    const [data, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('consumer', 'name phone')
        .populate('deliveryAgent', 'name phone')
        .lean(),
      this.orderModel.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    return order;
  }

  /** Consumers may only ever see their own orders; admin/agent see any order in the agency. */
  async getDetailForUser(id: string, agencyId: string, user: AuthenticatedUser) {
    const order = await this.orderModel
      .findById(id)
      .populate('consumer', 'name phone address location')
      .populate('deliveryAgent', 'name phone currentLocation')
      .populate('sourceWarehouse', 'name address');
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    if (user.role === Role.CONSUMER && (order.consumer as any)._id.toString() !== user.userId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    return order;
  }

  async getActivity(orderId: string, agencyId: string, user: AuthenticatedUser) {
    // getDetailForUser enforces the consumer-owns-this-order check — reuse it
    // purely for that guard before returning the event log.
    await this.getDetailForUser(orderId, agencyId, user);
    return this.orderEventModel
      .find({ agency: agencyId, order: orderId })
      .sort({ createdAt: 1 })
      .populate('actor', 'name role')
      .lean();
  }

  /** Live tracking snippet for an active delivery — current/last-known agent location + destination. */
  async getTracking(orderId: string, agencyId: string, user: AuthenticatedUser) {
    const order = await this.getDetailForUser(orderId, agencyId, user);
    const agent = order.deliveryAgent as any;
    return {
      status: order.status,
      isActive: [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT].includes(order.status),
      agent: agent ? { name: agent.name, phone: agent.phone, location: agent.currentLocation ?? null } : null,
      destination: (order.consumer as any)?.location ?? null,
    };
  }

  async assignDeliveryAgent(agencyId: string, orderId: string, deliveryAgentId: string) {
    const agent = await this.usersService.findByIdScopedOrThrow(deliveryAgentId, agencyId);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictAppException('ORDER_NOT_PENDING', 'Only pending orders can be assigned.');
    }
    order.deliveryAgent = new Types.ObjectId(deliveryAgentId);
    order.status = OrderStatus.ASSIGNED;
    await order.save();

    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.ASSIGNED,
      note: `Assigned to ${agent.name}`,
    });

    await this.notificationsService.createMany([
      {
        agencyId,
        recipientId: deliveryAgentId,
        type: NotificationType.ORDER_ASSIGNED,
        title: 'New delivery assigned',
        message: `You've been assigned a new order to deliver.`,
        relatedOrderId: order._id,
      },
      {
        agencyId,
        recipientId: order.consumer.toString(),
        type: NotificationType.ORDER_ASSIGNED,
        title: 'Order confirmed',
        message: `Your order has been assigned to a delivery agent.`,
        relatedOrderId: order._id,
      },
    ]);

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
        await this.warehousesService.recordMovement({
          agencyId,
          warehouseId: order.sourceWarehouse.toString(),
          type: FactoryMovementType.ORDER_DISPATCH,
          changes: { filled: negatedOrigin },
          recordedBy: deliveryAgentUserId,
          relatedOrder: order._id.toString(),
          relatedAgent: deliveryAgentUserId,
          session,
        });

        const agentModel = this.usersService.getModel();
        const agent = await agentModel.findById(deliveryAgentUserId).session(session);
        for (const [type, qty] of Object.entries(order.originQuantity)) {
          agent!.filledInventory[type] = (agent!.filledInventory[type] ?? 0) + qty;
        }
        agent!.markModified('filledInventory');
        await agent!.save({ session });
        order.status = OrderStatus.PICKED_UP;
        await order.save({ session });

        await this.logEvent(
          { agencyId, orderId: order._id, type: OrderEventType.PICKED_UP, actorId: deliveryAgentUserId },
          session,
        );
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

    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.IN_TRANSIT,
      actorId: deliveryAgentUserId,
      note: 'Out for delivery',
    });
    await this.notificationsService.create({
      agencyId,
      recipientId: order.consumer.toString(),
      type: NotificationType.DELIVERY_STARTED,
      title: 'Your delivery is on the way',
      message: 'The delivery agent has started heading to your location.',
      relatedOrderId: order._id,
    });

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
    let fullyDelivered = false;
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

        fullyDelivered = Object.values(order.quantity).every((v) => v === 0);
        order.status = fullyDelivered ? OrderStatus.DELIVERED : OrderStatus.PARTIAL_DELIVERY;
        order.isDone = fullyDelivered;
        await order.save({ session });

        await this.logEvent(
          {
            agencyId,
            orderId: order._id,
            type: fullyDelivered ? OrderEventType.DELIVERED : OrderEventType.PARTIAL_DELIVERY,
            actorId: deliveryAgentUserId,
            metadata: { deliveredQuantity: dto.deliveredQuantity, collectedEmpties: dto.collectedEmpties ?? {} },
          },
          session,
        );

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

        if (dto.payment) {
          await this.logEvent(
            {
              agencyId,
              orderId: order._id,
              type: OrderEventType.PAYMENT_RECORDED,
              actorId: deliveryAgentUserId,
              note: `${dto.payment.method} — ${dto.payment.amount}`,
              metadata: { method: dto.payment.method, amount: dto.payment.amount },
            },
            session,
          );
        }
      });
    } finally {
      await session.endSession();
    }

    await this.notificationsService.create({
      agencyId,
      recipientId: order.consumer.toString(),
      type: NotificationType.DELIVERY_COMPLETED,
      title: fullyDelivered ? 'Delivery completed' : 'Partial delivery completed',
      message: fullyDelivered
        ? 'Your order has been delivered. Thank you!'
        : 'Part of your order was delivered — the rest is still pending.',
      relatedOrderId: order._id,
    });
    if (dto.payment) {
      await this.notifyAdmins(agencyId, {
        type: NotificationType.PAYMENT_RECEIVED,
        title: 'Payment recorded',
        message: `${dto.payment.method} payment of ${dto.payment.amount} recorded.`,
        relatedOrderId: order._id,
        relatedCustomerId: order.consumer.toString(),
      });
    }

    const lowStock = await this.warehousesService.getLowStockSummary(agencyId);
    if (lowStock.length > 0) {
      await this.notifyAdmins(agencyId, {
        type: NotificationType.LOW_STOCK,
        title: 'Low stock alert',
        message: `${lowStock.map((s) => `${s.cylinderType}kg (${s.filledStock} left)`).join(', ')} running low.`,
      });
    }

    return order;
  }

  async cancel(agencyId: string, orderId: string, actorId: string) {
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
          await this.warehousesService.recordMovement({
            agencyId,
            warehouseId: order.sourceWarehouse.toString(),
            type: FactoryMovementType.ORDER_RETURN,
            changes: { filled: remaining },
            recordedBy: actorId,
            relatedOrder: order._id.toString(),
            relatedAgent: order.deliveryAgent!.toString(),
            session,
          });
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

    await this.logEvent({ agencyId, orderId: order._id, type: OrderEventType.CANCELLED, actorId });
    return order;
  }

  /** Distance-sorted list of not-yet-delivered orders a delivery agent could take on next. */
  async getNearbyOrders(agencyId: string, agentId: string) {
    const agent = await this.usersService.findByIdOrThrow(agentId);
    const orders = await this.orderModel
      .find({
        agency: agencyId,
        status: { $in: [OrderStatus.PENDING, OrderStatus.ASSIGNED] },
        $or: [{ deliveryAgent: null }, { deliveryAgent: agentId }],
      })
      .populate('consumer', 'name phone address location')
      .sort({ createdAt: 1 })
      .limit(50)
      .lean();

    const agentLoc = agent.currentLocation;
    const withDistance = orders.map((order: any) => {
      const dest = order.consumer?.location;
      const distanceKm = agentLoc && dest ? haversineKm(agentLoc, dest) : null;
      return { order, distanceKm };
    });

    withDistance.sort((a, b) => {
      if (a.distanceKm == null && b.distanceKm == null) return 0;
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });

    return withDistance;
  }
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
