import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, PipelineStage } from 'mongoose';
import { ConflictAppException, NotFoundAppException, ForbiddenAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { normalizeDateRange } from '../../common/utils/date-range.util';
import { CylinderMovementType, FactoryMovementType } from '../../common/enums/ledger.enum';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { LedgerService } from '../ledger/ledger.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES, isValidGeneratedId } from '../../common/identifiers/id-format.util';
import { MongooseTransactionContext } from '../../common/persistence/mongoose/mongoose-transaction-context';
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
    private readonly idGenerator: IdGeneratorService,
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

  private generateOtp(): string {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  /**
   * Delivery agents must never see an order's OTP (only admin/customer read
   * it out loud to them) — applied to every response path an agent can
   * reach, whether the source document is a hydrated Mongoose doc or a
   * plain lean() object.
   */
  private stripOtpForAgent<T extends Record<string, any>>(order: T): T {
    const plain: any = typeof order?.toObject === 'function' ? order.toObject() : { ...order };
    delete plain.deliveryOtp;
    return plain;
  }

  private async logEvent(
    params: {
      agencyId: string;
      orderId: string;
      type: OrderEventType;
      actorId?: string | null;
      note?: string;
      metadata?: Record<string, unknown>;
    },
    session?: ClientSession,
  ) {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.ORDER_EVENT, params.agencyId, session);
    return this.orderEventModel.create(
      [
        {
          _id,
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
    const unitPrices: Record<string, number> = {};
    for (const [type, qty] of Object.entries(dto.quantity)) {
      const price = await this.resolvePrice(agencyId, consumerId, type);
      unitPrices[type] = price;
      totalAmount += price * qty;
    }

    const _id = await this.idGenerator.generateId(ENTITY_CODES.ORDER, agencyId);
    const order = await this.orderModel.create({
      _id,
      agency: agencyId,
      consumer: consumerId,
      sourceWarehouse: warehouse._id,
      quantity: dto.quantity,
      originQuantity: dto.quantity,
      unitPrices,
      totalAmount,
      amountRemaining: totalAmount,
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
      deliveryOtp: this.generateOtp(),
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
    const filter: Record<string, unknown> = { agency: agencyId };
    if (user.role === Role.CONSUMER) filter.consumer = user.userId as string;
    if (user.role === Role.DELIVERY_AGENT && filters.deliveryAgent !== 'unassigned') {
      filter.deliveryAgent = user.userId as string;
    }

    if (filters.status) filter.status = filters.status;
    if (filters.paymentStatus) filter.paymentStatus = filters.paymentStatus;
    if (filters.consumer && user.role !== Role.CONSUMER) filter.consumer = filters.consumer;
    if (filters.deliveryAgent && filters.deliveryAgent !== 'unassigned' && user.role === Role.ADMIN) {
      filter.deliveryAgent = filters.deliveryAgent;
    }
    if (filters.deliveryAgent === 'unassigned' && user.role === Role.ADMIN) {
      filter.deliveryAgent = null;
    }
    const dateRange = normalizeDateRange(filters.from, filters.to);
    if (dateRange) filter.createdAt = dateRange;

    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);

    // Free-text search needs $lookup since it matches against the populated
    // consumer's name/phone (or the order's own id) — a plain find() can't
    // reach into a ref'd collection, so this path only runs when searching.
    if (filters.search?.trim()) {
      const searchTerm = filters.search.trim();
      const re = new RegExp(searchTerm, 'i');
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
              ...(isValidGeneratedId(searchTerm) ? [{ _id: searchTerm }] : []),
            ],
          },
        },
        { $sort: { createdAt: -1 } },
      ];
      const [data, countResult] = await Promise.all([
        this.orderModel.aggregate([...pipeline, { $skip: (page - 1) * limit }, { $limit: limit }]),
        this.orderModel.aggregate([...pipeline, { $count: 'total' }]),
      ]);
      return {
        data: user.role === Role.DELIVERY_AGENT ? data.map((o) => this.stripOtpForAgent(o)) : data,
        total: countResult[0]?.total ?? 0,
        page,
        limit,
      };
    }

    const [data, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('consumer', 'name phone address location')
        .populate('deliveryAgent', 'name phone')
        .lean(),
      this.orderModel.countDocuments(filter),
    ]);
    return {
      data: user.role === Role.DELIVERY_AGENT ? data.map((o) => this.stripOtpForAgent(o)) : data,
      total,
      page,
      limit,
    };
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
    return user.role === Role.DELIVERY_AGENT ? this.stripOtpForAgent(order) : order;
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
      isActive: [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY].includes(order.status),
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
    order.deliveryAgent = deliveryAgentId;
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
        const ctx = new MongooseTransactionContext(session);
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
          ctx,
        });

        const agent = await this.usersService.findByIdOrThrow(deliveryAgentUserId, ctx);
        const filledInventory = { ...agent.filledInventory };
        for (const [type, qty] of Object.entries(order.originQuantity)) {
          filledInventory[type] = (filledInventory[type] ?? 0) + qty;
        }
        await this.usersService.setInventory(deliveryAgentUserId, { filledInventory }, ctx);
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
    return this.stripOtpForAgent(order);
  }

  async markInTransit(agencyId: string, orderId: string, deliveryAgentUserId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.deliveryAgent || order.deliveryAgent.toString() !== deliveryAgentUserId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (order.status !== OrderStatus.PICKED_UP) {
      throw new ConflictAppException('ORDER_NOT_PICKED_UP', 'Order must be picked up before transit.');
    }
    // An agent can have several orders picked up at once, but only one can
    // actually be "out for delivery" — otherwise "where are you right now"
    // (live tracking, nearby-order suggestions) has no single answer.
    const alreadyActive = await this.orderModel.exists({
      agency: agencyId,
      deliveryAgent: deliveryAgentUserId,
      _id: { $ne: order._id },
      status: { $in: [OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY] },
    });
    if (alreadyActive) {
      throw new ConflictAppException(
        'AGENT_ALREADY_HAS_ACTIVE_DELIVERY',
        'Finish your current delivery before starting another.',
      );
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

    return this.stripOtpForAgent(order);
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
    // The OTP is the customer's proof the agent actually reached them —
    // enforced whenever the order has one (every order going forward);
    // orders created before this feature shipped have none and skip the
    // check entirely.
    if (order.deliveryOtp && order.deliveryOtp !== dto.otp) {
      throw new ConflictAppException(
        'INVALID_DELIVERY_OTP',
        'The OTP you entered is incorrect. Ask the customer for their delivery OTP.',
      );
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
    let exceededCreditLimit = false;
    try {
      await session.withTransaction(async () => {
        const ctx = new MongooseTransactionContext(session);
        const agent = await this.usersService.findByIdOrThrow(deliveryAgentUserId, ctx);
        const consumer = await this.usersService.findByIdOrThrow(order.consumer, ctx);
        const agentFilled = { ...agent.filledInventory };
        const agentEmpty = { ...agent.emptyInventory };
        const consumerEmpty = { ...consumer.emptyInventory };

        // The agent's truck inventory is a shared pool across every order
        // they're carrying stock for — this is the only place that actually
        // enforces "you can't deliver cylinders you don't physically have",
        // which the delivered-vs-remaining check above can't catch (that
        // only guards against over-delivering *this order*, not an empty
        // truck).
        for (const [type, qty] of Object.entries(dto.deliveredQuantity)) {
          if (qty <= 0) continue;
          const inTruck = agentFilled[type] ?? 0;
          if (qty > inTruck) {
            throw new ConflictAppException(
              'INSUFFICIENT_TRUCK_INVENTORY',
              `You only have ${inTruck} × ${type}kg in your truck — can't deliver ${qty}.`,
            );
          }
        }

        // A customer never sees a filled/empty split — they just have "N
        // cylinders". So from the moment a cylinder is handed over, it's
        // booked into the customer's emptyInventory rather than filled:
        // the agency's own stock accounting only cares about filled cylinders
        // it still owns (warehouse + truck); once delivered, whether it's
        // freshly full or nearly spent doesn't matter to *that* accounting —
        // what matters is it's now "out" and will eventually come back
        // empty. `consumer.filledInventory` is intentionally left at 0 going
        // forward (kept on the schema only for backward compatibility).
        for (const [type, qty] of Object.entries(dto.deliveredQuantity)) {
          agentFilled[type] = (agentFilled[type] ?? 0) - qty;
          consumerEmpty[type] = (consumerEmpty[type] ?? 0) + qty;
          order.quantity[type] = (order.quantity[type] ?? 0) - qty;
        }
        for (const [type, qty] of Object.entries(dto.collectedEmpties ?? {})) {
          if (qty <= 0) continue;
          const consumerHas = consumerEmpty[type] ?? 0;
          if (qty > consumerHas) {
            throw new ConflictAppException(
              'INSUFFICIENT_CUSTOMER_EMPTIES',
              `This customer only has ${consumerHas} × ${type}kg empties on record — can't collect ${qty}.`,
            );
          }
          consumerEmpty[type] = consumerHas - qty;
          agentEmpty[type] = (agentEmpty[type] ?? 0) + qty;
        }
        order.markModified('quantity');
        await this.usersService.setInventory(
          deliveryAgentUserId,
          { filledInventory: agentFilled, emptyInventory: agentEmpty },
          ctx,
        );
        await this.usersService.setInventory(order.consumer, { emptyInventory: consumerEmpty }, ctx);

        await this.cylinderTransactionModel.create(
          [
            {
              _id: await this.idGenerator.generateId(ENTITY_CODES.CYLINDER_TRANSACTION, agencyId, session),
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
                _id: await this.idGenerator.generateId(ENTITY_CODES.CYLINDER_TRANSACTION, agencyId, session),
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

        // Payment is deliberately decoupled from delivered *quantity* — an
        // agent can collect money for the whole order on a visit where they
        // only physically hand over part of it (see backend.md). If no
        // method is chosen, it defaults to credit/udhar rather than being
        // silently dropped.
        const rawAmount = dto.payment?.amount ?? 0;
        const method = dto.payment?.method ?? PaymentMethod.CREDIT;
        if (rawAmount > 0) {
          const remainingBeforePayment = Math.max(0, order.totalAmount - order.amountCollected);
          const appliedToOrder = Math.min(rawAmount, remainingBeforePayment);
          const excess = method === PaymentMethod.CREDIT ? 0 : rawAmount - appliedToOrder;

          order.paymentHistory.push({
            amount: rawAmount,
            method,
            receiptNumber: dto.payment?.receiptNumber,
            collectedAt: new Date(),
          });
          order.amountCollected += appliedToOrder;
          order.amountRemaining = Math.max(0, order.totalAmount - order.amountCollected);
          order.paymentStatus =
            order.amountRemaining === 0
              ? PaymentStatus.PAID
              : order.amountCollected > 0
                ? PaymentStatus.PARTIAL_PAID
                : PaymentStatus.UNPAID;

          if (excess > 0) {
            // Real money beyond what this order owes — held here (not
            // applied to udharBalanceCache yet) until admin verifies the
            // order, so an agent can't unilaterally grant themselves a
            // "confirmed" repayment that was never actually reconciled.
            order.pendingRepaymentAmount += excess;
          }

          if (method === PaymentMethod.CREDIT && appliedToOrder > 0) {
            // Must join this transaction's session, not start its own — two
            // sessions writing the same customer document at once deadlocks.
            // Never blocks (see chargeOrderToCredit) — a real delivery isn't
            // held up by a limit check; exceeding it instead blocks the
            // order from being marked complete until admin/customer resolve
            // it (see verifyAdmin).
            const { exceededLimit } = await this.ledgerService.chargeOrderToCredit(
              {
                agencyId,
                customerId: order.consumer.toString(),
                amount: appliedToOrder,
                orderId: order._id.toString(),
                createdBy: deliveryAgentUserId,
              },
              ctx,
            );
            exceededCreditLimit = exceededLimit;
          }
        }

        fullyDelivered = Object.values(order.quantity).every((v) => v === 0);
        order.status = fullyDelivered ? OrderStatus.DELIVERED : OrderStatus.PARTIAL_DELIVERY;
        // A partial delivery means the agent will be back for another visit —
        // that needs its own fresh OTP so the one just used can't be reused.
        // Nothing left to protect once the order is fully delivered.
        order.deliveryOtp = fullyDelivered ? null : this.generateOtp();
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

        if (rawAmount > 0) {
          await this.logEvent(
            {
              agencyId,
              orderId: order._id,
              type: OrderEventType.PAYMENT_RECORDED,
              actorId: deliveryAgentUserId,
              note: `${method} — ${rawAmount}`,
              metadata: { method, amount: rawAmount },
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
        ? 'Your order has been delivered — please confirm you received it.'
        : 'Part of your order was delivered — the rest is still pending.',
      relatedOrderId: order._id,
    });
    if (dto.payment) {
      await this.notifyAdmins(agencyId, {
        type: NotificationType.PAYMENT_RECEIVED,
        title: 'Payment recorded',
        message: `${dto.payment.method ?? PaymentMethod.CREDIT} payment of ${dto.payment.amount} recorded.`,
        relatedOrderId: order._id,
        relatedCustomerId: order.consumer.toString(),
      });
    }
    if (exceededCreditLimit) {
      const alert = {
        type: NotificationType.CREDIT_LIMIT_EXCEEDED,
        title: 'Udhar limit exceeded',
        message: 'This order pushed the customer past their udhar limit — it cannot be completed until resolved.',
        relatedOrderId: order._id,
        relatedCustomerId: order.consumer.toString(),
      };
      await this.notifyAdmins(agencyId, alert);
      await this.notificationsService.create({ ...alert, agencyId, recipientId: order.consumer.toString() });
    }

    const lowStock = await this.warehousesService.getLowStockSummary(agencyId);
    if (lowStock.length > 0) {
      await this.notifyAdmins(agencyId, {
        type: NotificationType.LOW_STOCK,
        title: 'Low stock alert',
        message: `${lowStock.map((s) => `${s.cylinderType}kg (${s.filledStock} left)`).join(', ')} running low.`,
      });
    }

    return this.stripOtpForAgent(order);
  }

  /** Consumer confirms they actually received the delivery — step 1 of 2 before an order can close. */
  async verifyCustomer(agencyId: string, orderId: string, consumerUserId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.consumer.toString() !== consumerUserId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    if (order.status !== OrderStatus.DELIVERED) {
      throw new ConflictAppException('ORDER_NOT_YET_DELIVERED', 'This order has not been fully delivered yet.');
    }
    if (!order.customerVerifiedAt) {
      order.customerVerifiedAt = new Date();
      await order.save();
      await this.logEvent({
        agencyId,
        orderId: order._id,
        type: OrderEventType.CUSTOMER_VERIFIED,
        actorId: consumerUserId,
      });
      await this.notifyAdmins(agencyId, {
        type: NotificationType.GENERAL,
        title: 'Customer confirmed delivery',
        message: `The customer confirmed receipt of order #${order._id.toString().slice(-6).toUpperCase()}.`,
        relatedOrderId: order._id,
        relatedCustomerId: consumerUserId,
      });
    }
    return order;
  }

  /**
   * Admin's final reconciliation step — step 2 of 2. Does NOT require the
   * customer to have verified first (that's informational only, shown to
   * admin as context); it DOES require the customer's udhar balance to be
   * within their limit, applying any pending overpayment-as-repayment first
   * so a repayment that brings them back under the limit still counts.
   */
  async verifyAdmin(agencyId: string, orderId: string, adminUserId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.status !== OrderStatus.DELIVERED) {
      throw new ConflictAppException('ORDER_NOT_YET_DELIVERED', 'This order has not been fully delivered yet.');
    }
    if (order.adminVerifiedAt) return order;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const ctx = new MongooseTransactionContext(session);
        if (order.pendingRepaymentAmount > 0) {
          await this.ledgerService.recordRepayment(
            {
              agencyId,
              customerId: order.consumer.toString(),
              amount: order.pendingRepaymentAmount,
              note: `Overpayment on order #${order._id.toString().slice(-6).toUpperCase()} applied as repayment`,
              createdBy: adminUserId,
            },
            ctx,
          );
          order.pendingRepaymentAmount = 0;
        }

        const consumer = await this.usersService.findByIdOrThrow(order.consumer, ctx);
        if (consumer.udharLimit != null && (consumer.udharBalanceCache ?? 0) > consumer.udharLimit) {
          throw new ConflictAppException(
            'UDHAR_LIMIT_EXCEEDED_BLOCKS_COMPLETION',
            `This customer's udhar balance (${consumer.udharBalanceCache}) is over their limit (${consumer.udharLimit}). Raise the limit or have them repay before completing this order.`,
          );
        }

        order.adminVerifiedAt = new Date();
        order.status = OrderStatus.COMPLETED;
        order.isDone = true;
        await order.save({ session });

        await this.logEvent(
          { agencyId, orderId: order._id, type: OrderEventType.ADMIN_VERIFIED, actorId: adminUserId },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    await this.notificationsService.create({
      agencyId,
      recipientId: order.consumer.toString(),
      type: NotificationType.ORDER_COMPLETED,
      title: 'Order completed',
      message: 'Your order has been verified and completed.',
      relatedOrderId: order._id,
    });
    return order;
  }

  /**
   * Flattened, paginated feed of every payment ever collected on an order —
   * any method (cash/UPI/card/credit) — for the admin Transactions page.
   * This is deliberately sourced from `Order.paymentHistory` rather than the
   * udhar LedgerEntry collection: the ledger only ever gets a row for
   * credit/udhar movements (see LedgerService), so cash/UPI/card payments —
   * the common case — never appeared there at all. Defaults to only
   * payments on admin-verified (status===completed) orders; pass
   * `verified: 'unverified'` to see payments an agent has collected that
   * admin hasn't reconciled yet, or `'all'` for both.
   */
  async listPayments(
    agencyId: string,
    filters: {
      customerId?: string;
      method?: string;
      from?: string;
      to?: string;
      verified?: 'verified' | 'unverified' | 'all';
      page?: number;
      limit?: number;
    } = {},
  ) {
    const match: Record<string, unknown> = { agency: agencyId };
    if (filters.customerId) match.consumer = filters.customerId;

    const verified = filters.verified ?? 'verified';
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);

    const pipeline: PipelineStage[] = [{ $match: match }, { $unwind: '$paymentHistory' }];

    const paymentMatch: Record<string, unknown> = {};
    if (filters.method) paymentMatch['paymentHistory.method'] = filters.method;
    const range = normalizeDateRange(filters.from, filters.to);
    if (range) paymentMatch['paymentHistory.collectedAt'] = range;
    if (verified === 'verified') paymentMatch.adminVerifiedAt = { $ne: null };
    else if (verified === 'unverified') paymentMatch.adminVerifiedAt = null;
    if (Object.keys(paymentMatch).length > 0) pipeline.push({ $match: paymentMatch });

    pipeline.push({ $sort: { 'paymentHistory.collectedAt': -1 } });

    pipeline.push({
      $facet: {
        data: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $lookup: { from: 'users', localField: 'consumer', foreignField: '_id', as: 'consumer' } },
          { $unwind: '$consumer' },
          { $lookup: { from: 'users', localField: 'deliveryAgent', foreignField: '_id', as: 'deliveryAgent' } },
          { $unwind: { path: '$deliveryAgent', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: { $concat: [{ $toString: '$_id' }, '-', { $toString: '$paymentHistory.collectedAt' }] },
              order: '$_id',
              orderStatus: '$status',
              verified: { $ne: ['$adminVerifiedAt', null] },
              consumer: { _id: '$consumer._id', name: '$consumer.name', phone: '$consumer.phone' },
              deliveryAgent: { _id: '$deliveryAgent._id', name: '$deliveryAgent.name' },
              amount: '$paymentHistory.amount',
              method: '$paymentHistory.method',
              receiptNumber: '$paymentHistory.receiptNumber',
              collectedAt: '$paymentHistory.collectedAt',
            },
          },
        ],
        totalCount: [{ $count: 'count' }],
      },
    });

    const [result] = await this.orderModel.aggregate(pipeline);
    return {
      data: result?.data ?? [],
      total: result?.totalCount?.[0]?.count ?? 0,
      page,
      limit,
    };
  }

  /** Sum of cash this agent is currently holding — orders they delivered that admin hasn't verified/reconciled yet. */
  async getAgentCashInHand(agencyId: string, agentId: string) {
    const result = await this.orderModel.aggregate([
      {
        $match: {
          agency: agencyId,
          deliveryAgent: agentId,
          adminVerifiedAt: null,
        },
      },
      { $unwind: '$paymentHistory' },
      { $match: { 'paymentHistory.method': PaymentMethod.CASH } },
      { $group: { _id: null, total: { $sum: '$paymentHistory.amount' } } },
    ]);
    return { cashInHand: result[0]?.total ?? 0 };
  }

  /**
   * Delivered-vs-collected cylinder totals for an agent's performance tab —
   * pulled from the CylinderTransaction audit trail (not OrderEvent), since
   * standalone empty-pickups (see collectEmptiesFromCustomer) never touch an
   * order at all and wouldn't show up there.
   */
  async getAgentCylinderStats(agencyId: string, agentId: string, filters: { from?: string; to?: string } = {}) {
    const dateRange = normalizeDateRange(filters.from, filters.to);
    const baseFilter: Record<string, unknown> = { agency: agencyId };
    if (dateRange) baseFilter.createdAt = dateRange;

    const [delivered, collected] = await Promise.all([
      this.cylinderTransactionModel
        .find({ ...baseFilter, from: agentId, type: CylinderMovementType.DROP })
        .lean(),
      this.cylinderTransactionModel
        .find({ ...baseFilter, to: agentId, type: CylinderMovementType.PICKUP })
        .lean(),
    ]);

    const deliveredByType: Record<string, number> = {};
    const collectedByType: Record<string, number> = {};
    const byDay = new Map<string, { date: string; delivered: number; collected: number }>();

    const dayKey = (d: Date) => d.toISOString().slice(0, 10);
    const bucket = (day: string) => {
      let entry = byDay.get(day);
      if (!entry) {
        entry = { date: day, delivered: 0, collected: 0 };
        byDay.set(day, entry);
      }
      return entry;
    };

    for (const txn of delivered as any[]) {
      const entry = bucket(dayKey(txn.createdAt));
      for (const [type, qty] of Object.entries(txn.cylinders) as [string, number][]) {
        deliveredByType[type] = (deliveredByType[type] ?? 0) + qty;
        entry.delivered += qty;
      }
    }
    for (const txn of collected as any[]) {
      const entry = bucket(dayKey(txn.createdAt));
      for (const [type, qty] of Object.entries(txn.cylinders) as [string, number][]) {
        collectedByType[type] = (collectedByType[type] ?? 0) + qty;
        entry.collected += qty;
      }
    }

    return {
      deliveredByType,
      collectedByType,
      overTime: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
    };
  }

  /** This agent's own activity log (every event they were the actor for) — for their admin-facing profile. */
  async getAgentActivity(
    agencyId: string,
    agentId: string,
    filters: { from?: string; to?: string; page?: number; limit?: number } = {},
  ) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const filter: Record<string, unknown> = { agency: agencyId, actor: agentId };
    const range = normalizeDateRange(filters.from, filters.to);
    if (range) filter.createdAt = range;

    const [data, total] = await Promise.all([
      this.orderEventModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('order', 'status totalAmount')
        .lean(),
      this.orderEventModel.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  async cancel(agencyId: string, orderId: string, actorId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if ([OrderStatus.DELIVERED, OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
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
          const ctx = new MongooseTransactionContext(session);
          const remaining = { ...order.quantity };
          await this.warehousesService.recordMovement({
            agencyId,
            warehouseId: order.sourceWarehouse.toString(),
            type: FactoryMovementType.ORDER_RETURN,
            changes: { filled: remaining },
            recordedBy: actorId,
            relatedOrder: order._id.toString(),
            relatedAgent: order.deliveryAgent!.toString(),
            ctx,
          });
          const agent = await this.usersService.findByIdOrThrow(order.deliveryAgent!, ctx);
          const filledInventory = { ...agent.filledInventory };
          for (const [type, qty] of Object.entries(order.quantity)) {
            filledInventory[type] = (filledInventory[type] ?? 0) - qty;
          }
          await this.usersService.setInventory(order.deliveryAgent!, { filledInventory }, ctx);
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
      return { order: this.stripOtpForAgent(order), distanceKm };
    });

    withDistance.sort((a, b) => {
      if (a.distanceKm == null && b.distanceKm == null) return 0;
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });

    return withDistance;
  }

  /**
   * A delivery agent collecting cylinders from a customer once the customer
   * has approved the pickup request (see PickupRequestsService) — not tied
   * to a specific order. The customer never tracks filled-vs-empty, so this
   * takes their ENTIRE current holding of each requested type (whatever mix
   * of filled/empty it happens to be) straight into the agent's empty truck
   * inventory, rather than a pre-agreed quantity that could go stale between
   * request and approval. Returns exactly what was collected (a type absent
   * from the result means the customer already had none of it).
   */
  async collectEmptiesFromCustomer(
    agencyId: string,
    agentId: string,
    customerId: string,
    cylinderTypes: string[],
  ): Promise<Record<string, number>> {
    const customerCheck = await this.usersService.findByIdScopedOrThrow(customerId, agencyId);
    if (customerCheck.role !== Role.CONSUMER) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }

    let collected: Record<string, number> = {};
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const ctx = new MongooseTransactionContext(session);
        const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
        const customer = await this.usersService.findByIdOrThrow(customerId, ctx);
        const agentEmpty = { ...agent.emptyInventory };
        const customerEmpty = { ...customer.emptyInventory };
        const customerFilled = { ...customer.filledInventory };

        for (const type of cylinderTypes) {
          const qty = (customerEmpty[type] ?? 0) + (customerFilled[type] ?? 0);
          if (qty <= 0) continue;
          customerEmpty[type] = 0;
          customerFilled[type] = 0;
          agentEmpty[type] = (agentEmpty[type] ?? 0) + qty;
          collected[type] = qty;
        }
        if (Object.keys(collected).length === 0) return;

        await this.usersService.setInventory(
          customerId,
          { emptyInventory: customerEmpty, filledInventory: customerFilled },
          ctx,
        );
        await this.usersService.setInventory(agentId, { emptyInventory: agentEmpty }, ctx);

        await this.cylinderTransactionModel.create(
          [
            {
              _id: await this.idGenerator.generateId(ENTITY_CODES.CYLINDER_TRANSACTION, agencyId, session),
              agency: agencyId,
              order: null,
              type: CylinderMovementType.PICKUP,
              from: customerId,
              to: agentId,
              cylinders: collected,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    return collected;
  }

  /**
   * A delivery agent dropping empties from their truck at any warehouse
   * (not necessarily the one they picked up filled stock from) — they
   * choose which warehouse, unlike order dispatch which is always the
   * order's own sourceWarehouse.
   */
  async returnEmptiesToWarehouse(
    agencyId: string,
    agentId: string,
    warehouseId: string,
    quantities: Record<string, number>,
  ) {
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const ctx = new MongooseTransactionContext(session);
        const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
        const emptyInventory = { ...agent.emptyInventory };

        for (const [type, qty] of Object.entries(quantities)) {
          if (qty <= 0) continue;
          const agentHas = emptyInventory[type] ?? 0;
          if (qty > agentHas) {
            throw new ConflictAppException(
              'INSUFFICIENT_TRUCK_INVENTORY',
              `You only have ${agentHas} × ${type}kg empties in your truck — can't return ${qty}.`,
            );
          }
          emptyInventory[type] = agentHas - qty;
        }
        await this.usersService.setInventory(agentId, { emptyInventory }, ctx);

        await this.warehousesService.recordMovement({
          agencyId,
          warehouseId,
          type: FactoryMovementType.AGENT_EMPTY_RETURN,
          changes: { empty: quantities },
          recordedBy: agentId,
          relatedAgent: agentId,
          ctx,
        });
      });
    } finally {
      await session.endSession();
    }

    return this.usersService.findByIdOrThrow(agentId);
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
