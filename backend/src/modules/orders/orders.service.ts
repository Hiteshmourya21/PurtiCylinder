import { CustomerCancelDto, CustomerCancelReason } from './dto/customer-cancel.dto';
import { FailedVisitReason, ReportFailedVisitDto } from './dto/failed-visit.dto';
import { Inject, Injectable } from '@nestjs/common';
import { ENTITY_CODES, padSequence } from '../../common/identifiers/id-format.util';
import { addQuantities, negateQuantities } from '../../common/utils/quantity.util';
import { FeedQuery } from '../../common/utils/feed.util';
import {
  ConflictAppException,
  NotFoundAppException,
  ForbiddenAppException,
} from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { normalizeDateRange } from '../../common/utils/date-range.util';
import { haversineKm, sortByDistanceKm } from '../../common/utils/geo.util';
import { CylinderMovementType, FactoryMovementType } from '../../common/enums/ledger.enum';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { PermissionMode, resolvePermissions } from '../users/permissions/personal-permissions';
import { WarehousesService } from '../warehouses/warehouses.service';
import { LedgerService } from '../ledger/ledger.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { requestRef } from '../notifications/request-ref';
import { TransactionContext, UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { OrderEventType } from './schemas/order-event.schema';
import { PlaceOrderDto } from './dto/place-order.dto';
import { DeliverOrderDto, PaymentInputDto } from './dto/deliver-order.dto';
import { CompleteByAgentDto, CompletePartialDto } from './dto/complete-partial.dto';
import { OrderSettlementDto } from './dto/settle-order.dto';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ORDER_REPOSITORY, OrderRecord, OrderRepository } from './repositories/order.repository';
import { OFFICE_CASH } from './schemas/order.schema';
import {
  CYLINDER_TRANSACTION_REPOSITORY,
  CylinderTransactionRepository,
} from './repositories/cylinder-transaction.repository';
import { ORDER_EVENT_REPOSITORY, OrderEventRepository } from './repositories/order-event.repository';
import { AgentSuggestionService, AgentSuggestionInput } from './services/agent-suggestion.service';
import { TaxInvoiceService } from './services/tax-invoice.service';
import { AttendanceService } from '../attendance/attendance.service';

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
  // Delivery Pro delivery slots — orders with a customer-proposed window
  // still awaiting admin/manager confirmation. The Action Center's "Needs
  // Slot Confirmation" card is the only consumer.
  needsSlotConfirmation?: boolean;
  // Part-delivered orders an agent reported as "customer doesn't need the
  // rest" — waiting for completePartial.
  restNotNeeded?: boolean;
  // Orders whose agent is waiting for permission to load extra cylinders.
  extraLoadPending?: boolean;
  // Orders whose agent asked the agency to complete them.
  completionPending?: boolean;
  // Orders nobody took at the door, waiting for the agency to decide.
  visitFailed?: boolean;
}

const FAILED_VISIT_TEXT: Record<FailedVisitReason, string> = {
  [FailedVisitReason.NOT_HOME]: 'Nobody was at home',
  [FailedVisitReason.REFUSED]: 'The customer did not want it',
  [FailedVisitReason.WRONG_ADDRESS]: 'The address was wrong',
  [FailedVisitReason.NO_MONEY]: 'The customer had no money',
  [FailedVisitReason.OTHER]: 'Another reason',
};

const CUSTOMER_CANCEL_TEXT: Record<CustomerCancelReason, string> = {
  [CustomerCancelReason.MISTAKE]: 'Ordered by mistake',
  [CustomerCancelReason.NOT_NEEDED]: 'Not needed any more',
  [CustomerCancelReason.TOO_LATE]: 'Taking too long',
  [CustomerCancelReason.BOUGHT_ELSEWHERE]: 'Bought somewhere else',
  [CustomerCancelReason.OTHER]: 'Another reason',
};

const INTERNAL_EVENT_TYPES = [
  OrderEventType.EXTRA_LOAD_REQUESTED,
  OrderEventType.EXTRA_LOAD_APPROVED,
  OrderEventType.EXTRA_LOAD_REJECTED,
  OrderEventType.LOADED_MORE,
  OrderEventType.COMPLETION_REQUESTED,
  OrderEventType.COMPLETION_REJECTED,
];

const describeCylinders = (quantity: Record<string, number>) =>
  Object.entries(quantity)
    .map(([type, qty]) => `${qty} × ${type}kg`)
    .join(', ');

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

/** Sums of paise-level amounts drift (0.1 + 0.2), and a khata must not. */
const toPaisa = (amount: number) => Math.round(amount * 100) / 100;

/** Filled cylinders of one size on the truck that none of these loaded orders needs. */
export function spareOnTruck(
  filled: Record<string, number> | undefined,
  loaded: Record<string, number>[],
  type: string,
): number {
  const needed = loaded.reduce((sum, quantity) => sum + (quantity[type] ?? 0), 0);
  return Math.max(0, (filled?.[type] ?? 0) - needed);
}

const sumAmounts = (payments: { amount: number }[]) =>
  toPaisa(payments.reduce((sum, payment) => sum + payment.amount, 0));

/** Who closes an order. An agent only their own, and only right after delivering. */
type Closer = { userId: string; isAgent?: boolean };

type Settlement = OrderSettlementDto | OrderSettlementDto[];
/** A manager's request saved before split payments holds one payment, not a list. */
const asList = (settlement?: Settlement | null): OrderSettlementDto[] =>
  !settlement ? [] : Array.isArray(settlement) ? settlement : [settlement];

const MONEY_EVENTS: Partial<Record<OrderEventType, string>> = {
  [OrderEventType.PAYMENT_RECORDED]: 'payment',
  [OrderEventType.ADMIN_VERIFIED]: 'order_closed',
  [OrderEventType.COMPLETED_BY_AGENT]: 'order_closed',
  [OrderEventType.COMPLETED_PARTIAL]: 'order_closed_short',
  [OrderEventType.CANCELLED]: 'order_cancelled',
};

@Injectable()
export class OrdersService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(CYLINDER_TRANSACTION_REPOSITORY)
    private readonly cylinderTransactions: CylinderTransactionRepository,
    @Inject(ORDER_EVENT_REPOSITORY) private readonly orderEvents: OrderEventRepository,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
    private readonly warehousesService: WarehousesService,
    private readonly ledgerService: LedgerService,
    private readonly notificationsService: NotificationsService,
    private readonly agentSuggestionService: AgentSuggestionService,
    private readonly attendanceService: AttendanceService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    private readonly taxInvoices: TaxInvoiceService,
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

  // Real (not just UI-hidden) gate, same discipline as liveTracking on
  // PATCH /delivery/location — Delivery Pro's assignment-suggestions and
  // nearest-drop endpoints are its paid surface, so both must be re-checked
  // server-side regardless of what the frontend shows.
  private async assertDeliveryProEnabled(agencyId: string): Promise<void> {
    const hasDeliveryPro = await this.agenciesService.hasFeature(agencyId, 'deliveryPro');
    if (!hasDeliveryPro) {
      throw new ConflictAppException(
        'DELIVERY_PRO_NOT_ON_PLAN',
        'Delivery Pro is not enabled for your agency. Ask your admin to add the Delivery Pro add-on.',
      );
    }
  }

  generateOtp(): string {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  /**
   * Delivery agents must never see an order's OTP (only admin/customer read
   * it out loud to them) — applied to every response path an agent can reach.
   */
  private stripOtpForAgent<T extends Record<string, any>>(order: T): T {
    const plain: any = { ...order };
    delete plain.deliveryOtp;
    return plain;
  }

  /** Customers are told that the agent never sees their rating. */
  private hideRatingFromAgent<T extends Record<string, any>>(order: T, user: AuthenticatedUser): T {
    return user.role === Role.DELIVERY_AGENT ? { ...order, rating: null } : order;
  }

  private logEvent(
    params: {
      agencyId: string;
      orderId: string;
      type: OrderEventType;
      actorId?: string | null;
      note?: string;
      metadata?: Record<string, unknown>;
    },
    ctx?: TransactionContext,
  ) {
    return this.orderEvents.create(
      {
        agencyId: params.agencyId,
        orderId: params.orderId,
        type: params.type,
        actorId: params.actorId ?? null,
        note: params.note,
        metadata: params.metadata ?? {},
      },
      ctx,
    );
  }

  /** For account deletion: what must be finished first. */
  countOpenForCustomer(agencyId: string, customerId: string) {
    return this.orders.countOpenForCustomer(agencyId, customerId);
  }

  countActiveForAgent(agencyId: string, agentId: string) {
    return this.orders.countActiveForAgent(agencyId, agentId);
  }

  private async notifyAdmins(
    agencyId: string,
    input: Omit<Parameters<NotificationsService['create']>[0], 'agencyId' | 'recipientId'>,
  ) {
    const admins = await this.usersService.listByAgency(agencyId, Role.ADMIN);
    await this.notificationsService.createMany(
      admins.map((admin) => ({ ...input, agencyId, recipientId: admin._id.toString() })),
    );
  }

  async placeOrder(
    agencyId: string,
    consumerId: string,
    dto: PlaceOrderDto,
    actor?: AuthenticatedUser,
    bypassApprovalGate = false,
  ) {
    if (actor?.role === Role.MANAGER) {
      await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.CREATE_ORDER);
      if (!bypassApprovalGate) {
        const requiresApproval = await this.usersService.managerActionRequiresApproval(
          actor,
          ManagerPermissionKey.CREATE_ORDER,
        );
        if (requiresApproval) {
          const pending = await this.usersService.enqueueManagerAction({
            agencyId,
            manager: actor,
            permission: ManagerPermissionKey.CREATE_ORDER,
            targetType: 'order',
            targetId: null,
            summary: `Place a new order (${JSON.stringify(dto.quantity)})`,
            payload: { consumerId, dto },
          });
          return { pending: true as const, pendingActionId: pending._id };
        }
      }
    }
    // Enforced here (not just in the controller) so this can never regress
    // into a cross-tenant hole regardless of who calls it.
    const consumer = await this.usersService.findByIdScopedOrThrow(consumerId, agencyId);
    if (consumer.deletedAt) {
      throw new ConflictAppException(
        'ACCOUNT_DELETED',
        'This account was deleted and can no longer be changed.',
      );
    }

    // Same month start as AnalyticsService.getUsage.
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    await this.agenciesService.assertWithinLimit(
      agencyId,
      'maxOrdersPerMonth',
      () => this.orders.countPlacedSince(agencyId, startOfMonth),
      {
        code: 'ORDER_LIMIT_REACHED',
        message: () =>
          'The agency has reached its number of orders for this month. No new orders can be placed.',
      },
    );

    let requestedSlot: { windowStart: Date; windowEnd: Date } | null = null;
    if (dto.requestedSlot) {
      await this.assertDeliveryProEnabled(agencyId);
      const windowStart = new Date(dto.requestedSlot.windowStart);
      const windowEnd = new Date(dto.requestedSlot.windowEnd);
      if (windowEnd <= windowStart) {
        throw new ConflictAppException(
          'INVALID_DELIVERY_SLOT',
          'The delivery window end must be after its start.',
        );
      }
      requestedSlot = { windowStart, windowEnd };
    }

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

    const order = await this.orders.create({
      agencyId,
      consumerId,
      sourceWarehouseId: warehouse._id,
      area: consumer.area ?? null,
      quantity: dto.quantity,
      originQuantity: dto.quantity,
      unitPrices,
      totalAmount,
      amountRemaining: totalAmount,
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
      deliveryOtp: this.generateOtp(),
      requestedSlot,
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

    if (actor?.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId,
        actor,
        permission: ManagerPermissionKey.CREATE_ORDER,
        targetType: 'order',
        targetId: order._id,
        summary: `Placed order for ${consumer.name} (${JSON.stringify(dto.quantity)})`,
      });
    }

    return order;
  }

  async listForUser(agencyId: string, user: AuthenticatedUser, filters: OrderListFilters = {}) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (user.role === Role.CONSUMER) filter.consumer = user.userId as string;
    // Always forced for a delivery agent, regardless of what `filters.deliveryAgent`
    // asks for — an earlier version skipped this when the filter value was
    // literally 'unassigned', which meant filter.deliveryAgent never got set
    // at all for that combination (the two 'unassigned'/explicit-id branches
    // below are both admin-only) and returned every order in the agency to
    // any delivery agent who asked for it. 'unassigned' stays meaningful
    // only for admins and managers.
    const isStaff = user.role === Role.ADMIN || user.role === Role.MANAGER;
    if (user.role === Role.DELIVERY_AGENT) {
      filter.deliveryAgent = user.userId as string;
    }

    // One, or several with commas: "assigned,in-transit".
    if (filters.status) filter.status = { $in: filters.status.split(',') };
    if (filters.paymentStatus) filter.paymentStatus = filters.paymentStatus;
    if (filters.consumer && user.role !== Role.CONSUMER) filter.consumer = filters.consumer;
    if (filters.deliveryAgent && filters.deliveryAgent !== 'unassigned' && isStaff) {
      filter.deliveryAgent = filters.deliveryAgent;
    }
    if (filters.deliveryAgent === 'unassigned' && isStaff) {
      filter.deliveryAgent = null;
    }
    if (filters.needsSlotConfirmation) {
      filter.requestedSlot = { $ne: null };
      filter.slotConfirmedAt = null;
    }
    if (filters.restNotNeeded) {
      filter.status = OrderStatus.PARTIAL_DELIVERY;
      filter.restNotNeeded = true;
    }
    if (filters.extraLoadPending) {
      filter.status = OrderStatus.ASSIGNED;
      filter['extraLoad.status'] = 'pending';
    }
    if (filters.completionPending) {
      filter.status = { $in: [OrderStatus.DELIVERED, OrderStatus.PARTIAL_DELIVERY] };
      filter['completionRequest.status'] = 'pending';
      filter.deliveryAgent = { $ne: null };
    }
    if (filters.visitFailed) {
      filter.status = OrderStatus.PICKED_UP;
      filter['failedVisit.waiting'] = true;
    }
    const dateRange = normalizeDateRange(filters.from, filters.to);
    if (dateRange) filter.createdAt = dateRange;

    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);

    const searchTerm = filters.search?.trim();
    const { data, total } = await this.orders.list(
      // $and, so that a search can never undo the "only my own orders" above.
      searchTerm ? { $and: [filter, await this.searchFilter(agencyId, searchTerm)] } : filter,
      { page, limit },
    );

    const hideOtp =
      user.role === Role.DELIVERY_AGENT ||
      (user.role === Role.MANAGER &&
        !(await this.usersService.hasManagerPermission(user, ManagerPermissionKey.VIEW_DELIVERY_OTP)));
    return {
      data: data.map((o) => this.hideRatingFromAgent(hideOtp ? this.stripOtpForAgent(o) : o, user)),
      total,
      page,
      limit,
    };
  }

  /** The customer's name or phone, or the order's number: "1042" or "#001042", as people see and read it out. */
  private async searchFilter(agencyId: string, term: string): Promise<Record<string, unknown>> {
    const customerIds = await this.usersService.findCustomerIds(agencyId, term);
    const orderIds = [term];
    const number = /^#?0*(\d{1,9})$/.exec(term)?.[1];
    if (number) orderIds.push(`${agencyId}-${ENTITY_CODES.ORDER}-${padSequence(Number(number))}`);
    return { $or: [{ consumer: { $in: customerIds } }, { _id: { $in: orderIds } }] };
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const order = await this.orders.findById(id);
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    return order;
  }

  /** Consumers may only ever see their own orders; a delivery agent only orders assigned to them; admin sees any order in the agency. */
  async getDetailForUser(id: string, agencyId: string, user: AuthenticatedUser) {
    const found = await this.orders.findByIdWithFullRelations(id);
    if (!found) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(found.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    // Whoever takes the payment must know what is already paid ahead. What the
    // customer owes is not the agent's business, so the balance itself stays out.
    const { udharBalanceCache = 0, ...consumer } = found.consumer as any;
    const order = { ...found, consumer, customerAdvance: toPaisa(Math.max(0, -udharBalanceCache)) };
    if (user.role === Role.CONSUMER && (order.consumer as any)._id.toString() !== user.userId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    if (
      user.role === Role.DELIVERY_AGENT &&
      (!order.deliveryAgent || (order.deliveryAgent as any)._id.toString() !== user.userId)
    ) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    // A manager is warehouse-scoped, not agent-scoped — unlike a delivery
    // agent, they can see any order in their agency (same as admin); the
    // OTP is what's gated behind a specific permission, not the order itself.
    if (user.role === Role.DELIVERY_AGENT)
      return this.hideRatingFromAgent(this.stripOtpForAgent(order), user);
    if (user.role === Role.MANAGER) {
      const canViewOtp = await this.usersService.hasManagerPermission(
        user,
        ManagerPermissionKey.VIEW_DELIVERY_OTP,
      );
      return canViewOtp ? order : this.stripOtpForAgent(order);
    }
    return order;
  }

  /** Money taken for orders, and the closing or cancelling that settles their bill. */
  /** What went to customers and came back from them. */
  listCylinderFeed(agencyId: string, query: FeedQuery) {
    return this.cylinderTransactions.listFeed(agencyId, query);
  }

  async listMoneyEvents(agencyId: string, query: FeedQuery) {
    const events = await this.orderEvents.listByTypes(
      agencyId,
      Object.keys(MONEY_EVENTS) as OrderEventType[],
      query,
    );
    return events.map(({ _id, createdAt, type, actor, order, note, metadata }) => {
      const isPayment = type === OrderEventType.PAYMENT_RECORDED;
      return {
        _id,
        at: createdAt as Date,
        type: MONEY_EVENTS[type]!,
        actor,
        customer: order?.consumer ?? null,
        agent: null,
        order: order?._id ?? null,
        amount: isPayment ? Number(metadata.amount) : null,
        expected: null,
        method: isPayment ? String(metadata.method) : null,
        // A payment's note only repeats its method and amount.
        note: isPayment ? null : (note ?? null),
      };
    });
  }

  /** What the agent's loaded orders still need from the truck. */
  listLoadedQuantities(agencyId: string, agentId: string, ctx?: TransactionContext) {
    return this.orders.listLoadedQuantities(agencyId, agentId, ctx);
  }

  /** When the customer last received cylinders of this order. Null: never. */
  async lastDeliveredAt(agencyId: string, orderId: string): Promise<Date | null> {
    const events = await this.orderEvents.listForOrder(agencyId, orderId);
    const types = [OrderEventType.DELIVERED, OrderEventType.PARTIAL_DELIVERY];
    const last = events.filter((event) => types.includes(event.type)).pop();
    return last?.createdAt ?? null;
  }

  /** For another module's step on this order, such as a faulty cylinder. */
  recordEvent(
    params: { agencyId: string; orderId: string; type: OrderEventType; actorId: string; note?: string },
    ctx?: TransactionContext,
  ) {
    return this.logEvent(params, ctx);
  }

  async getActivity(orderId: string, agencyId: string, user: AuthenticatedUser) {
    // getDetailForUser enforces the consumer-owns-this-order check — reuse it
    // purely for that guard before returning the event log.
    await this.getDetailForUser(orderId, agencyId, user);
    const events = await this.orderEvents.listForOrder(agencyId, orderId);
    if (user.role !== Role.CONSUMER) return events;
    // How the agent loads their truck is internal to the agency.
    return events.filter((event) => !INTERNAL_EVENT_TYPES.includes(event.type));
  }

  /** Live tracking snippet for an active delivery — current/last-known agent location + destination. */
  async getTracking(orderId: string, agencyId: string, user: AuthenticatedUser) {
    const order = await this.getDetailForUser(orderId, agencyId, user);
    const agent = order.deliveryAgent as any;
    return {
      status: order.status,
      isActive: [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY].includes(
        order.status,
      ),
      agent: agent ? { name: agent.name, phone: agent.phone, location: agent.currentLocation ?? null } : null,
      destination: (order.consumer as any)?.location ?? null,
    };
  }

  /**
   * Either a first assignment (order still `pending`, no reason needed) or
   * a reassignment (order already `assigned`, before physical pickup —
   * reason required, previous assignment stays visible in the OrderEvent
   * timeline). Once an order is picked up, its ownership is never silently
   * changed here — see markPickedUp for why (truck inventory has already
   * moved). See §19-21 of the 2026-09-19 Delivery Pro expansion brief.
   */
  async assignDeliveryAgent(
    agencyId: string,
    orderId: string,
    deliveryAgentId: string,
    priority?: 'normal' | 'high' | 'urgent' | null,
    expectedDeliveryBy?: Date,
    reason?: string,
    actor?: AuthenticatedUser,
    bypassApprovalGate = false,
  ) {
    const agent = await this.usersService.findByIdScopedOrThrow(deliveryAgentId, agencyId);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);

    // Loaded, out for delivery or part-delivered: the rest goes to another
    // agent. The cylinders stay on the first agent's truck as spare stock, to
    // return with "Return Filled"; the new agent loads from the godown.
    const isLoaded =
      [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY].includes(order.status) &&
      !order.restNotNeeded;
    const isReassignment = order.status === OrderStatus.ASSIGNED || isLoaded;
    if (order.status !== OrderStatus.PENDING && !isReassignment) {
      throw new ConflictAppException(
        'ORDER_CANNOT_BE_ASSIGNED',
        'This order is finished, so it cannot be given to an agent.',
      );
    }
    if (isLoaded && order.deliveryAgent?.toString() === deliveryAgentId) {
      throw new ConflictAppException(
        'ALREADY_THIS_AGENT',
        'This agent already has the order. Choose another one.',
      );
    }
    if (isReassignment && !reason?.trim()) {
      throw new ConflictAppException(
        'REASSIGNMENT_REASON_REQUIRED',
        'A reason is required to reassign an order.',
      );
    }
    const primaryPermission = isReassignment
      ? ManagerPermissionKey.REASSIGN_ORDER
      : ManagerPermissionKey.ASSIGN_ORDER;
    if (actor) {
      await this.usersService.assertManagerAllowed(actor, primaryPermission);
      if (priority !== undefined) {
        await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.SET_PRIORITY);
      }
      if (expectedDeliveryBy !== undefined) {
        await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.SET_EXPECTED_DELIVERY);
      }

      if (!bypassApprovalGate) {
        const permissionsInPlay = [
          primaryPermission,
          ...(priority !== undefined ? [ManagerPermissionKey.SET_PRIORITY] : []),
          ...(expectedDeliveryBy !== undefined ? [ManagerPermissionKey.SET_EXPECTED_DELIVERY] : []),
        ];
        const anyRequiresApproval = (
          await Promise.all(
            permissionsInPlay.map((p) => this.usersService.managerActionRequiresApproval(actor, p)),
          )
        ).some(Boolean);
        if (anyRequiresApproval) {
          const pending = await this.usersService.enqueueManagerAction({
            agencyId,
            manager: actor,
            permission: primaryPermission,
            targetType: 'order',
            targetId: orderId,
            summary: `${isReassignment ? 'Reassign' : 'Assign'} order to ${agent.name}`,
            payload: {
              orderId,
              deliveryAgentId,
              priority: priority ?? null,
              expectedDeliveryBy: expectedDeliveryBy ? expectedDeliveryBy.toISOString() : null,
              reason: reason ?? null,
              // Distinguishes "priority/expectedDeliveryBy was never passed"
              // (undefined -> leave the order's existing value alone on
              // replay) from "was explicitly passed as null/a value" — the
              // null coercion above would otherwise collapse both cases.
              priorityProvided: priority !== undefined,
              expectedDeliveryByProvided: expectedDeliveryBy !== undefined,
            },
          });
          return { pending: true as const, pendingActionId: pending._id };
        }
      }
    }

    const previousAgentId = order.deliveryAgent;
    const resolvedPriority = priority !== undefined ? priority : order.priority;
    const resolvedExpectedDeliveryBy = expectedDeliveryBy ?? order.expectedDeliveryBy ?? null;
    const promisedDeliveryBy = await this.computePromisedDeliveryBy(
      agencyId,
      resolvedPriority,
      resolvedExpectedDeliveryBy,
    );

    const patch: Partial<OrderRecord> = {
      deliveryAgent: deliveryAgentId,
      status: OrderStatus.ASSIGNED,
      priority: resolvedPriority,
      expectedDeliveryBy: resolvedExpectedDeliveryBy,
      promisedDeliveryBy,
      // A reassignment or a changed deadline gets a fresh delay window —
      // never carries over a flag raised against the previous agent/deadline.
      delayFlaggedAt: null,
      // The request belonged to whoever was going to load the truck.
      extraLoad: null,
      completionRequest: null,
      // Choosing another agent answers it. The count of tries stays.
      ...(order.failedVisit ? { failedVisit: { ...order.failedVisit, waiting: false } } : {}),
    };
    // The agent may be recording a delivery on it right now, or the customer
    // cancelling it. Whoever is second must see what the first one did.
    const updated = await this.unitOfWork.runInTransaction(async (ctx) => {
      const current = await this.orders.findById(orderId, ctx);
      const isSame =
        current?.status === order.status &&
        current.deliveryAgent?.toString() === order.deliveryAgent?.toString() &&
        current.amountCollected === order.amountCollected &&
        current.deliveryOtp === order.deliveryOtp;
      if (!isSame) {
        throw new ConflictAppException('ORDER_CHANGED', 'This order just changed. Open it again and retry.');
      }
      return (await this.orders.update(orderId, patch, ctx))!;
    });

    if (isReassignment) {
      const previousAgent = previousAgentId ? await this.usersService.findByIdOrThrow(previousAgentId) : null;
      await this.logEvent({
        agencyId,
        orderId: order._id,
        type: OrderEventType.REASSIGNED,
        note: `Reassigned from ${previousAgent?.name ?? 'unassigned'} to ${agent.name}: ${reason}`,
        metadata: { previousAgentId, newAgentId: deliveryAgentId, reason },
      });

      const notifications = [
        {
          agencyId,
          recipientId: deliveryAgentId,
          type: NotificationType.ORDER_ASSIGNED,
          title: 'Delivery assigned to you',
          message: `An order has been reassigned to you.`,
          relatedOrderId: order._id,
        },
      ];
      if (previousAgentId && previousAgentId !== deliveryAgentId) {
        notifications.push({
          agencyId,
          recipientId: previousAgentId,
          type: NotificationType.GENERAL,
          title: 'Order reassigned',
          message: isLoaded
            ? `Order #${orderId.slice(-6).toUpperCase()} is now with another agent. Its cylinders stay on your truck. Return them, or use them for another order.`
            : `An order previously assigned to you has been reassigned to another agent.`,
          relatedOrderId: order._id,
        });
      }
      if (isLoaded) {
        notifications.push({
          agencyId,
          recipientId: order.consumer.toString(),
          type: NotificationType.GENERAL,
          title: 'Another agent will come',
          message: `${agent.name} will now bring your order.`,
          relatedOrderId: order._id,
        });
      }
      await this.notificationsService.createMany(notifications);
    } else {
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
    }

    if (actor?.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId,
        actor,
        permission: primaryPermission,
        targetType: 'order',
        targetId: orderId,
        summary: `${isReassignment ? 'Reassigned' : 'Assigned'} order to ${agent.name}`,
      });
    }

    return updated;
  }

  /** An agent takes an unassigned order. The owner allows it (`agentsCanTakeOrders`). */
  async takeOrder(agencyId: string, orderId: string, agentId: string) {
    const { agentsCanTakeOrders } = await this.permissionsOf(agencyId, agentId);
    if (!agentsCanTakeOrders) {
      throw new ConflictAppException(
        'TAKING_ORDERS_OFF',
        'Your agency gives out the orders. Ask them for this one.',
      );
    }
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    // A second tap, or a retry after a lost reply.
    if (order.status === OrderStatus.ASSIGNED && order.deliveryAgent?.toString() === agentId) {
      return this.stripOtpForAgent(order);
    }

    const promisedDeliveryBy = await this.computePromisedDeliveryBy(
      agencyId,
      order.priority,
      order.expectedDeliveryBy ?? null,
    );
    const taken = await this.orders.assignIfPending(orderId, agencyId, agentId, promisedDeliveryBy);
    if (!taken) {
      throw new ConflictAppException(
        'ORDER_ALREADY_TAKEN',
        'This order is no longer free. Choose another one.',
      );
    }

    const agent = await this.usersService.findByIdOrThrow(agentId);
    await this.logEvent({
      agencyId,
      orderId,
      type: OrderEventType.ASSIGNED,
      actorId: agentId,
      note: `Taken by ${agent.name}`,
    });
    await Promise.all([
      this.notifyAdmins(agencyId, {
        type: NotificationType.ORDER_ASSIGNED,
        title: 'An agent took an order',
        message: `${agent.name} will deliver this order.`,
        relatedOrderId: orderId,
      }),
      this.notificationsService.create({
        agencyId,
        recipientId: order.consumer.toString(),
        type: NotificationType.ORDER_ASSIGNED,
        title: 'Order confirmed',
        message: 'Your order has been assigned to a delivery agent.',
        relatedOrderId: orderId,
      }),
    ]);
    return this.stripOtpForAgent(taken);
  }

  /**
   * A delay is calculated ONLY when one of two conditions held at
   * assignment time: (A) the admin explicitly set an expected delivery
   * date/time, or (B) the agency has SLA enabled AND the order has a
   * priority set. Otherwise there is no deadline, no delay calculation, no
   * "delayed" badge — never an arbitrary delay just because an order is
   * old (see §27 of the expansion brief).
   */
  private async computePromisedDeliveryBy(
    agencyId: string,
    priority: 'normal' | 'high' | 'urgent' | null,
    expectedDeliveryBy: Date | null,
  ): Promise<Date | null> {
    if (expectedDeliveryBy) return expectedDeliveryBy;
    if (!priority) return null;
    const agency = await this.agenciesService.findByIdOrThrow(agencyId);
    const sla = agency.config?.defaultSlaMinutes;
    if (!sla?.enabled) return null;
    const minutes = sla[priority] ?? 240;
    return new Date(Date.now() + minutes * 60_000);
  }

  async markPickedUp(
    agencyId: string,
    orderId: string,
    deliveryAgentUserId: string,
    extraQuantity?: Record<string, number>,
    fromGodownInput?: Record<string, number>,
  ) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.deliveryAgent || order.deliveryAgent.toString() !== deliveryAgentUserId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (order.status !== OrderStatus.ASSIGNED) {
      throw new ConflictAppException('ORDER_NOT_ASSIGNED', 'Order must be in "assigned" status to pick up.');
    }
    const extra = await this.resolveExtraLoad(agencyId, order, deliveryAgentUserId, extraQuantity);
    const hasExtra = Object.keys(extra).length > 0;

    // `quantity`, not `originQuantity`: part of it may be delivered already.
    const fromGodown = fromGodownInput
      ? await this.cleanQuantity(agencyId, fromGodownInput)
      : Object.fromEntries(Object.entries(order.quantity).filter(([, qty]) => qty > 0));
    for (const [type, qty] of Object.entries(fromGodown)) {
      if (qty > (order.quantity[type] ?? 0)) {
        throw new ConflictAppException(
          'LOAD_EXCEEDS_ORDER',
          'This is more than the order still needs from the godown.',
        );
      }
    }

    const updated = await this.unitOfWork.runInTransaction(async (ctx) => {
      // The customer may have cancelled it a moment ago.
      const current = await this.orders.findById(orderId, ctx);
      if (
        current?.status !== OrderStatus.ASSIGNED ||
        current.deliveryAgent?.toString() !== deliveryAgentUserId
      ) {
        throw new ConflictAppException('ORDER_CHANGED', 'This order just changed. Open it again and retry.');
      }
      const agent = await this.usersService.findByIdOrThrow(deliveryAgentUserId, ctx);
      if (Object.keys(fromGodown).length === 0) {
        const others = await this.orders.listLoadedQuantities(agencyId, deliveryAgentUserId, ctx, orderId);
        const hasSpare = Object.entries(order.quantity).some(
          ([type, qty]) => qty > 0 && spareOnTruck(agent.filledInventory, others, type) > 0,
        );
        if (!hasSpare) {
          throw new ConflictAppException(
            'NOTHING_TO_DELIVER',
            'Your truck has no spare cylinders for this order. Load it from the godown.',
          );
        }
      }
      await this.dispatchToTruck(agencyId, order, deliveryAgentUserId, fromGodown, ctx);

      if (hasExtra) {
        // Its own movement, so the stock history shows the extra apart from the order.
        await this.warehousesService.recordMovement({
          agencyId,
          warehouseId: order.sourceWarehouse.toString(),
          type: FactoryMovementType.ORDER_DISPATCH,
          changes: { filled: Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, -v])) },
          recordedBy: deliveryAgentUserId,
          relatedOrder: order._id.toString(),
          relatedAgent: deliveryAgentUserId,
          note: 'Extra cylinders loaded with the order',
          ctx,
        });
      }

      const filledInventory = { ...agent.filledInventory };
      for (const [type, qty] of [...Object.entries(fromGodown), ...Object.entries(extra)]) {
        filledInventory[type] = (filledInventory[type] ?? 0) + qty;
      }
      await this.usersService.setInventory(deliveryAgentUserId, { filledInventory }, ctx);
      const result = (await this.orders.update(
        orderId,
        {
          status: OrderStatus.PICKED_UP,
          extraLoad: hasExtra
            ? {
                status: 'loaded',
                quantity: extra,
                note: order.extraLoad?.note ?? null,
                decidedBy: order.extraLoad?.decidedBy ?? null,
              }
            : null,
        },
        ctx,
      ))!;

      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: OrderEventType.PICKED_UP,
          actorId: deliveryAgentUserId,
          metadata: {
            ...(hasExtra ? { extraQuantity: extra } : {}),
            ...(fromGodownInput ? { fromGodown } : {}),
          },
        },
        ctx,
      );
      return result;
    });
    return this.stripOtpForAgent(updated);
  }

  /** Godown to truck, for this order. Nothing to move is fine: the truck had it already. */
  private async dispatchToTruck(
    agencyId: string,
    order: OrderRecord,
    agentId: string,
    quantity: Record<string, number>,
    ctx: TransactionContext,
  ) {
    if (Object.keys(quantity).length === 0) return;
    await this.warehousesService.recordMovement({
      agencyId,
      warehouseId: order.sourceWarehouse.toString(),
      type: FactoryMovementType.ORDER_DISPATCH,
      changes: { filled: Object.fromEntries(Object.entries(quantity).map(([type, qty]) => [type, -qty])) },
      recordedBy: agentId,
      relatedOrder: order._id.toString(),
      relatedAgent: agentId,
      ctx,
    });
  }

  /**
   * One trip to one godown for several assigned orders, and for what this
   * godown's loaded orders are still short of. All of the chosen orders count as
   * loaded, even when the agent takes less: the truck is one shared stock.
   */
  async loadTruck(
    agencyId: string,
    agentId: string,
    input: { orderIds: string[]; warehouseId: string; quantity: Record<string, number> },
  ) {
    const { orderIds, warehouseId } = input;
    const quantity = await this.cleanQuantity(agencyId, input.quantity);
    if (orderIds.length === 0 && Object.keys(quantity).length === 0) {
      throw new ConflictAppException(
        'INVALID_CYLINDER_QUANTITY',
        'Enter how many cylinders you are loading.',
      );
    }
    const { extraLoadMode: mode } = await this.permissionsOf(agencyId, agentId);

    await this.unitOfWork.runInTransaction(async (ctx) => {
      const chosen: OrderRecord[] = [];
      for (const orderId of orderIds) {
        const order = await this.orders.findById(orderId, ctx);
        if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
        assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
        // Cancelled, moved to another agent, or a second tap.
        if (order.status !== OrderStatus.ASSIGNED || order.deliveryAgent?.toString() !== agentId) {
          throw new ConflictAppException(
            'ORDERS_CHANGED',
            'One of these orders just changed. Check the list and try again.',
          );
        }
        if (order.sourceWarehouse.toString() !== warehouseId) {
          throw new ConflictAppException('ONE_GODOWN_AT_A_TIME', 'Load the orders of one godown at a time.');
        }
        chosen.push(order);
      }

      const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
      const loaded = await this.orders.listLoadedOrders(agencyId, agentId, ctx);
      const isHere = (order: { sourceWarehouse: string }) => order.sourceWarehouse.toString() === warehouseId;
      const here = [...chosen, ...loaded.filter(isHere)].map((order) => order.quantity);
      const elsewhere = loaded.filter((order) => !isHere(order)).map((order) => order.quantity);

      const forOrders: Record<string, number> = {};
      const extra: Record<string, number> = {};
      for (const [type, qty] of Object.entries(quantity)) {
        const needed = here.reduce((sum, each) => sum + (each[type] ?? 0), 0);
        const missing = Math.max(0, needed - spareOnTruck(agent.filledInventory, elsewhere, type));
        if (missing > 0) forOrders[type] = Math.min(qty, missing);
        if (qty > missing) extra[type] = qty - missing;
      }
      this.assertExtraAllowed(mode, chosen, extra);

      const filledInventory = { ...agent.filledInventory };
      for (const [type, qty] of Object.entries(quantity)) {
        filledInventory[type] = (filledInventory[type] ?? 0) + qty;
      }
      const allLoaded = loaded.map((order) => order.quantity);
      const canGiveSomething = chosen.some((order) =>
        Object.entries(order.quantity).some(
          ([type, qty]) =>
            qty > 0 && (quantity[type] > 0 || spareOnTruck(agent.filledInventory, allLoaded, type) > 0),
        ),
      );
      if (chosen.length > 0 && !canGiveSomething) {
        throw new ConflictAppException(
          'NOTHING_TO_DELIVER',
          'Your truck has no spare cylinders for this order. Load it from the godown.',
        );
      }

      // The extra apart, so the stock history shows it.
      const extraOrder = chosen.find((order) => order.extraLoad?.status === 'approved') ?? chosen[0];
      const movements = [
        { filled: forOrders, note: `Loaded for ${chosen.length} orders`, relatedOrder: undefined },
        { filled: extra, note: 'Extra cylinders loaded', relatedOrder: extraOrder?._id.toString() },
      ];
      for (const { filled, note, relatedOrder } of movements) {
        if (Object.keys(filled).length === 0) continue;
        await this.warehousesService.recordMovement({
          agencyId,
          warehouseId,
          type: FactoryMovementType.ORDER_DISPATCH,
          changes: { filled: Object.fromEntries(Object.entries(filled).map(([type, qty]) => [type, -qty])) },
          recordedBy: agentId,
          relatedOrder,
          relatedAgent: agentId,
          note,
          ctx,
        });
      }
      await this.usersService.setInventory(agentId, { filledInventory }, ctx);

      for (const order of chosen) {
        const hasExtra = order === extraOrder && Object.keys(extra).length > 0;
        await this.orders.update(
          order._id.toString(),
          {
            status: OrderStatus.PICKED_UP,
            extraLoad: hasExtra
              ? {
                  status: 'loaded',
                  quantity: extra,
                  note: order.extraLoad?.note ?? null,
                  decidedBy: order.extraLoad?.decidedBy ?? null,
                }
              : null,
          },
          ctx,
        );
        await this.logEvent(
          {
            agencyId,
            orderId: order._id,
            type: OrderEventType.PICKED_UP,
            actorId: agentId,
            metadata: { loadedTogether: chosen.length, ...(hasExtra ? { extraQuantity: extra } : {}) },
          },
          ctx,
        );
      }
    });
    return { loaded: orderIds.length };
  }

  /** `extra` is over what these orders need. Approvals are given per order, so they add up. */
  private assertExtraAllowed(mode: PermissionMode, orders: OrderRecord[], extra: Record<string, number>) {
    if (Object.keys(extra).length === 0 || mode === 'allowed') return;
    if (mode === 'off') {
      throw new ConflictAppException(
        'EXTRA_LOAD_NOT_ALLOWED',
        'Your agency does not allow loading more than the order.',
      );
    }
    const approved = orders.filter((order) => order.extraLoad?.status === 'approved');
    const isApproved = Object.entries(extra).every(
      ([type, qty]) =>
        qty <= approved.reduce((sum, order) => sum + (order.extraLoad!.quantity[type] ?? 0), 0),
    );
    if (!isApproved) {
      throw new ConflictAppException(
        'EXTRA_LOAD_NEEDS_APPROVAL',
        'Extra cylinders need approval from your agency first.',
      );
    }
  }

  /**
   * The rest of an order that started with fewer cylinders on the truck than
   * it needs. Never more than that shortage: carrying extra has its own rules.
   */
  async loadMore(agencyId: string, orderId: string, agentId: string, input: Record<string, number>) {
    const quantity = await this.cleanQuantity(agencyId, input);
    if (Object.keys(quantity).length === 0) {
      throw new ConflictAppException(
        'INVALID_CYLINDER_QUANTITY',
        'Enter how many cylinders you are loading.',
      );
    }
    const updated = await this.unitOfWork.runInTransaction(async (ctx) => {
      const order = await this.orders.findById(orderId, ctx);
      if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
      assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
      if (order.deliveryAgent?.toString() !== agentId) {
        throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
      }
      const isLoaded = [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY].includes(
        order.status,
      );
      if (!isLoaded || order.restNotNeeded) {
        throw new ConflictAppException('ORDER_NOT_DELIVERABLE', 'Order is not in a deliverable state.');
      }
      const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
      const others = await this.orders.listLoadedQuantities(agencyId, agentId, ctx, orderId);
      const filledInventory = { ...agent.filledInventory };
      for (const [type, qty] of Object.entries(quantity)) {
        const missing = (order.quantity[type] ?? 0) - spareOnTruck(agent.filledInventory, others, type);
        if (qty > missing) {
          throw new ConflictAppException(
            'LOAD_EXCEEDS_ORDER',
            'This is more than the order still needs from the godown.',
          );
        }
        filledInventory[type] = (filledInventory[type] ?? 0) + qty;
      }
      await this.dispatchToTruck(agencyId, order, agentId, quantity, ctx);
      await this.usersService.setInventory(agentId, { filledInventory }, ctx);
      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: OrderEventType.LOADED_MORE,
          actorId: agentId,
          note: describeCylinders(quantity),
          metadata: { quantity },
        },
        ctx,
      );
      return order;
    });
    return this.stripOtpForAgent(updated);
  }

  /** Keeps positive whole counts of sizes this agency sells; rejects anything else. */
  private async cleanQuantity(
    agencyId: string,
    quantity: Record<string, number> | undefined,
  ): Promise<Record<string, number>> {
    const entries = Object.entries(quantity ?? {}).filter(([, qty]) => qty !== 0);
    if (entries.length === 0) return {};
    const agency = await this.agenciesService.findByIdOrThrow(agencyId);
    for (const [type, qty] of entries) {
      if (!agency.config.cylinderTypes.includes(type) || !Number.isInteger(qty) || qty < 0) {
        throw new ConflictAppException(
          'INVALID_CYLINDER_QUANTITY',
          'Enter whole numbers for the cylinder sizes your agency sells.',
        );
      }
    }
    return Object.fromEntries(entries);
  }

  /** What this agent or customer may do: their own rules first, then the agency's settings. */
  private async permissionsOf(agencyId: string, personId: string) {
    const [agency, person] = await Promise.all([
      this.agenciesService.findByIdOrThrow(agencyId),
      this.usersService.findByIdOrThrow(personId),
    ]);
    return resolvePermissions(agency.config, person);
  }

  /** What the agent may load on top of this order. Loading the order alone is always allowed. */
  private async resolveExtraLoad(
    agencyId: string,
    order: OrderRecord,
    agentId: string,
    requested?: Record<string, number>,
  ): Promise<Record<string, number>> {
    const extra = await this.cleanQuantity(agencyId, requested);
    if (Object.keys(extra).length === 0) return extra;

    const { extraLoadMode: mode } = await this.permissionsOf(agencyId, agentId);
    if (mode === 'off') {
      throw new ConflictAppException(
        'EXTRA_LOAD_NOT_ALLOWED',
        'Your agency does not allow loading more than the order.',
      );
    }
    if (mode === 'approval') {
      const approved = order.extraLoad?.status === 'approved' ? order.extraLoad.quantity : null;
      const withinApproval =
        approved && Object.entries(extra).every(([type, qty]) => qty <= (approved[type] ?? 0));
      if (!withinApproval) {
        throw new ConflictAppException(
          'EXTRA_LOAD_NEEDS_APPROVAL',
          'Extra cylinders need approval from your agency first.',
        );
      }
    }
    return extra;
  }

  /** Agent asks to carry more than the order. Moves no stock; markPickedUp does, once approved. */
  async requestExtraLoad(
    agencyId: string,
    orderId: string,
    agentId: string,
    quantity: Record<string, number>,
    note?: string,
  ) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.deliveryAgent || order.deliveryAgent.toString() !== agentId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (order.status !== OrderStatus.ASSIGNED) {
      throw new ConflictAppException('ORDER_NOT_ASSIGNED', 'This order is already loaded.');
    }
    const { extraLoadMode: mode } = await this.permissionsOf(agencyId, agentId);
    if (mode !== 'approval') {
      throw new ConflictAppException(
        mode === 'off' ? 'EXTRA_LOAD_NOT_ALLOWED' : 'EXTRA_LOAD_NO_APPROVAL_NEEDED',
        mode === 'off'
          ? 'Your agency does not allow loading more than the order.'
          : 'You can load extra cylinders without asking.',
      );
    }
    const extra = await this.cleanQuantity(agencyId, quantity);
    if (Object.keys(extra).length === 0) {
      throw new ConflictAppException('INVALID_CYLINDER_QUANTITY', 'Enter how many extra cylinders you need.');
    }

    const updated = (await this.orders.update(orderId, {
      extraLoad: {
        status: 'pending',
        quantity: extra,
        note: note?.trim() || null,
        decidedBy: null,
        requestedAt: new Date(),
      },
    }))!;
    await this.logEvent({
      agencyId,
      orderId,
      type: OrderEventType.EXTRA_LOAD_REQUESTED,
      actorId: agentId,
      note: note?.trim() || undefined,
      metadata: { quantity: extra },
    });
    const agent = await this.usersService.findByIdOrThrow(agentId);
    await this.notifyAdmins(agencyId, {
      type: NotificationType.GENERAL,
      title: 'Extra cylinders requested',
      message: `${agent.name} wants to load ${describeCylinders(extra)} extra.`,
      relatedOrderId: orderId,
      requestRef: requestRef('extra_load', orderId),
    });
    return this.stripOtpForAgent(updated);
  }

  /** Admin, or a manager with APPROVE_EXTRA_LOAD, answers requestExtraLoad. May allow fewer than asked. */
  async decideExtraLoad(
    agencyId: string,
    orderId: string,
    actor: AuthenticatedUser,
    decision: { approve: boolean; quantity?: Record<string, number> },
    bypassApprovalGate = false,
  ) {
    await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.APPROVE_EXTRA_LOAD);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.status !== OrderStatus.ASSIGNED || order.extraLoad?.status !== 'pending') {
      throw new ConflictAppException('EXTRA_LOAD_REQUEST_CLOSED', 'This request is no longer open.');
    }
    const asked = order.extraLoad.quantity;
    const allowed =
      decision.approve && decision.quantity ? await this.cleanQuantity(agencyId, decision.quantity) : asked;
    if (decision.approve) {
      const tooMany = Object.entries(allowed).some(([type, qty]) => qty > (asked[type] ?? 0));
      if (tooMany || Object.keys(allowed).length === 0) {
        throw new ConflictAppException(
          'INVALID_CYLINDER_QUANTITY',
          'Approve at least one cylinder, and no more than the agent asked for.',
        );
      }
    }

    const shortId = orderId.slice(-6).toUpperCase();
    const verb = decision.approve ? 'Approve' : 'Reject';
    if (actor.role === Role.MANAGER && !bypassApprovalGate) {
      const requiresApproval = await this.usersService.managerActionRequiresApproval(
        actor,
        ManagerPermissionKey.APPROVE_EXTRA_LOAD,
      );
      if (requiresApproval) {
        const pending = await this.usersService.enqueueManagerAction({
          agencyId,
          manager: actor,
          permission: ManagerPermissionKey.APPROVE_EXTRA_LOAD,
          targetType: 'order',
          targetId: orderId,
          summary: `${verb} extra cylinders for order #${shortId} (${describeCylinders(allowed)})`,
          payload: { orderId, approve: decision.approve, quantity: decision.approve ? allowed : null },
        });
        return { pending: true as const, pendingActionId: pending._id };
      }
    }

    const updated = await this.unitOfWork.runInTransaction(async (ctx) => {
      // Re-read: of two answers at the same moment only the first counts.
      const current = await this.orders.findById(orderId, ctx);
      if (current?.status !== OrderStatus.ASSIGNED || current.extraLoad?.status !== 'pending') {
        throw new ConflictAppException('EXTRA_LOAD_REQUEST_CLOSED', 'This request is no longer open.');
      }
      const result = (await this.orders.update(
        orderId,
        {
          extraLoad: {
            ...current.extraLoad,
            status: decision.approve ? 'approved' : 'rejected',
            quantity: allowed,
            decidedBy: actor.userId as string,
          },
        },
        ctx,
      ))!;
      await this.logEvent(
        {
          agencyId,
          orderId,
          type: decision.approve ? OrderEventType.EXTRA_LOAD_APPROVED : OrderEventType.EXTRA_LOAD_REJECTED,
          actorId: actor.userId as string,
          metadata: { quantity: allowed },
        },
        ctx,
      );
      return result;
    });
    await this.notificationsService.create({
      agencyId,
      recipientId: order.deliveryAgent!.toString(),
      type: NotificationType.GENERAL,
      title: decision.approve ? 'Extra cylinders approved' : 'Extra cylinders not approved',
      message: decision.approve
        ? `You can load ${describeCylinders(allowed)} extra with order #${shortId}.`
        : `Load only what order #${shortId} needs.`,
      relatedOrderId: orderId,
    });
    if (actor.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId,
        actor,
        permission: ManagerPermissionKey.APPROVE_EXTRA_LOAD,
        targetType: 'order',
        targetId: orderId,
        summary: `${decision.approve ? 'Approved' : 'Rejected'} extra cylinders for order #${shortId}`,
      });
    }
    return updated;
  }

  /**
   * A warehouse manager's witness record that they physically verified how
   * many cylinders were actually loaded for this delivery — deliberately
   * NOT a re-run of markPickedUp (that already moved stock from the
   * warehouse to the agent's truck pool, credited to the agent, not the
   * manager). This never touches inventory; it's audit-trail only.
   */
  async confirmPickup(
    agencyId: string,
    orderId: string,
    actor: AuthenticatedUser,
    confirmedQuantity?: Record<string, number>,
    bypassApprovalGate = false,
  ) {
    await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.CONFIRM_PICKUP);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if ([OrderStatus.PENDING, OrderStatus.ASSIGNED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new ConflictAppException(
        'ORDER_NOT_YET_PICKED_UP',
        'This order has not been picked up yet — nothing to confirm.',
      );
    }

    if (!bypassApprovalGate) {
      const requiresApproval = await this.usersService.managerActionRequiresApproval(
        actor,
        ManagerPermissionKey.CONFIRM_PICKUP,
      );
      if (requiresApproval) {
        const pending = await this.usersService.enqueueManagerAction({
          agencyId,
          manager: actor,
          permission: ManagerPermissionKey.CONFIRM_PICKUP,
          targetType: 'order',
          targetId: orderId,
          summary: `Confirm truck pickup for order #${orderId.slice(-6).toUpperCase()}`,
          payload: { orderId, confirmedQuantity: confirmedQuantity ?? null },
        });
        return { pending: true as const, pendingActionId: pending._id };
      }
    }

    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.PICKUP_CONFIRMED,
      actorId: actor.userId as string,
      metadata: confirmedQuantity ? { confirmedQuantity } : {},
    });
    await this.usersService.recordManagerAudit({
      agencyId,
      actor,
      permission: ManagerPermissionKey.CONFIRM_PICKUP,
      targetType: 'order',
      targetId: orderId,
      summary: `Confirmed truck pickup for order #${orderId.slice(-6).toUpperCase()}`,
    });
    return { success: true };
  }

  /**
   * Delivery Pro delivery slots — admin/manager confirms (both args
   * omitted) or adjusts (either/both passed) the customer's proposed
   * `requestedSlot`. Deliberately does NOT introduce a second "confirmed
   * window" field: this just sets `expectedDeliveryBy` to the resolved
   * window's end, the same admin-entered-deadline field
   * assignDeliveryAgent already reads — so a slot confirmed before
   * assignment flows straight into the existing SLA/priority machinery
   * with no extra plumbing. Whether it counts as "confirmed" or "adjusted"
   * is derived by the caller comparing `expectedDeliveryBy` to
   * `requestedSlot.windowEnd`, not stored separately.
   */
  async confirmSlot(
    agencyId: string,
    orderId: string,
    actor: AuthenticatedUser,
    windowStart?: string,
    windowEnd?: string,
    bypassApprovalGate = false,
  ) {
    await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.CONFIRM_DELIVERY_SLOT);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.requestedSlot) {
      throw new ConflictAppException(
        'NO_DELIVERY_SLOT_REQUESTED',
        'This order has no proposed delivery slot to confirm.',
      );
    }

    if (!bypassApprovalGate) {
      const requiresApproval = await this.usersService.managerActionRequiresApproval(
        actor,
        ManagerPermissionKey.CONFIRM_DELIVERY_SLOT,
      );
      if (requiresApproval) {
        const pending = await this.usersService.enqueueManagerAction({
          agencyId,
          manager: actor,
          permission: ManagerPermissionKey.CONFIRM_DELIVERY_SLOT,
          targetType: 'order',
          targetId: orderId,
          summary: `Confirm delivery slot for order #${orderId.slice(-6).toUpperCase()}`,
          payload: { orderId, windowStart: windowStart ?? null, windowEnd: windowEnd ?? null },
        });
        return { pending: true as const, pendingActionId: pending._id };
      }
    }

    const resolvedWindowStart = windowStart ? new Date(windowStart) : order.requestedSlot.windowStart;
    const resolvedWindowEnd = windowEnd ? new Date(windowEnd) : order.requestedSlot.windowEnd;
    if (resolvedWindowEnd <= resolvedWindowStart) {
      throw new ConflictAppException(
        'INVALID_DELIVERY_SLOT',
        'The delivery window end must be after its start.',
      );
    }
    const wasAdjusted = resolvedWindowEnd.getTime() !== order.requestedSlot.windowEnd.getTime();

    const updated = (await this.orders.update(orderId, {
      expectedDeliveryBy: resolvedWindowEnd,
      slotConfirmedAt: new Date(),
    }))!;

    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.SLOT_CONFIRMED,
      actorId: actor.userId as string,
      note: wasAdjusted ? 'Delivery slot adjusted' : 'Delivery slot confirmed',
      metadata: { windowStart: resolvedWindowStart, windowEnd: resolvedWindowEnd, adjusted: wasAdjusted },
    });
    await this.usersService.recordManagerAudit({
      agencyId,
      actor,
      permission: ManagerPermissionKey.CONFIRM_DELIVERY_SLOT,
      targetType: 'order',
      targetId: orderId,
      summary: `${wasAdjusted ? 'Adjusted' : 'Confirmed'} delivery slot for order #${orderId.slice(-6).toUpperCase()}`,
    });
    return updated;
  }

  /**
   * The agent was there, but nobody took the cylinders. They stay on the truck,
   * the agent is free for the next delivery, and the agency decides what
   * happens: go again, another agent, or cancel.
   */
  async reportFailedVisit(agencyId: string, orderId: string, agentId: string, dto: ReportFailedVisitDto) {
    const note = dto.note?.trim() || null;
    const { updated, count } = await this.unitOfWork.runInTransaction(async (ctx) => {
      const order = await this.orders.findById(orderId, ctx);
      if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
      assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
      if (order.deliveryAgent?.toString() !== agentId) {
        throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
      }
      if (
        ![OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY].includes(order.status) ||
        order.restNotNeeded
      ) {
        throw new ConflictAppException('ORDER_NOT_DELIVERABLE', 'Order is not in a deliverable state.');
      }
      const tries = (order.failedVisit?.count ?? 0) + 1;
      const saved = (await this.orders.update(
        orderId,
        {
          // Loaded, also when a part was given before: `quantity` still says what is left.
          status: OrderStatus.PICKED_UP,
          failedVisit: { reason: dto.reason, note, at: new Date(), count: tries, waiting: true },
        },
        ctx,
      ))!;
      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: OrderEventType.VISIT_FAILED,
          actorId: agentId,
          note: [FAILED_VISIT_TEXT[dto.reason], note].filter(Boolean).join(': '),
          metadata: { reason: dto.reason, count: tries },
        },
        ctx,
      );
      return { updated: saved, count: tries };
    });

    const reason = FAILED_VISIT_TEXT[dto.reason];
    const consumerId = updated.consumer.toString();
    await this.notifyAdmins(agencyId, {
      type: NotificationType.GENERAL,
      title: 'Could not deliver',
      message: `Order #${orderId.slice(-6).toUpperCase()}: ${reason}. Try ${count}. Choose what happens next.`,
      relatedOrderId: updated._id,
      relatedCustomerId: consumerId,
    });
    await this.notificationsService.create({
      agencyId,
      recipientId: consumerId,
      type: NotificationType.GENERAL,
      title: 'We came but could not deliver',
      message: `Reason: ${reason}. Your agency will tell you what happens next.`,
      relatedOrderId: updated._id,
    });
    return this.stripOtpForAgent(updated);
  }

  /** The agency's answer to a failed visit: the same agent goes again. */
  async allowAnotherVisit(agencyId: string, orderId: string, actor: AuthenticatedUser) {
    await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.REASSIGN_ORDER);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.status !== OrderStatus.PICKED_UP || !order.failedVisit?.waiting) {
      throw new ConflictAppException('NO_FAILED_VISIT', 'This order is not waiting for a decision.');
    }
    const updated = (await this.orders.update(orderId, {
      failedVisit: { ...order.failedVisit, waiting: false },
    }))!;
    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.VISIT_AGAIN,
      actorId: actor.userId as string,
    });
    if (order.deliveryAgent) {
      await this.notificationsService.create({
        agencyId,
        recipientId: order.deliveryAgent.toString(),
        type: NotificationType.GENERAL,
        title: 'Try this delivery again',
        message: `Your agency asks you to deliver order #${orderId.slice(-6).toUpperCase()} again.`,
        relatedOrderId: order._id,
      });
    }
    return updated;
  }

  private assertVisitAllowed(order: OrderRecord) {
    if (order.failedVisit?.waiting) {
      throw new ConflictAppException(
        'WAITING_FOR_AGENCY',
        'Your agency decides first what happens with this order.',
      );
    }
  }

  async markInTransit(agencyId: string, orderId: string, deliveryAgentUserId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!order.deliveryAgent || order.deliveryAgent.toString() !== deliveryAgentUserId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (order.status !== OrderStatus.PICKED_UP) {
      throw new ConflictAppException('ORDER_NOT_PICKED_UP', 'Order must be picked up before transit.');
    }
    this.assertVisitAllowed(order);
    // An agent can have several orders picked up at once, but only one can
    // actually be "out for delivery" — otherwise "where are you right now"
    // (live tracking, nearby-order suggestions) has no single answer.
    const alreadyActive = await this.orders.existsActiveForAgent(agencyId, deliveryAgentUserId, order._id);
    if (alreadyActive) {
      throw new ConflictAppException(
        'AGENT_ALREADY_HAS_ACTIVE_DELIVERY',
        'Finish your current delivery before starting another.',
      );
    }
    const updated = (await this.orders.update(orderId, { status: OrderStatus.IN_TRANSIT }))!;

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

    return this.stripOtpForAgent(updated);
  }

  async deliver(agencyId: string, orderId: string, deliveryAgentUserId: string, dto: DeliverOrderDto) {
    const placed = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (!placed.deliveryAgent || placed.deliveryAgent.toString() !== deliveryAgentUserId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (
      ![OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY].includes(placed.status)
    ) {
      throw new ConflictAppException('ORDER_NOT_DELIVERABLE', 'Order is not in a deliverable state.');
    }
    this.assertVisitAllowed(placed);
    // The OTP is the customer's proof the agent actually reached them —
    // enforced whenever the order has one (every order going forward);
    // orders created before this feature shipped have none and skip the
    // check entirely.
    if (placed.deliveryOtp && placed.deliveryOtp !== dto.otp) {
      throw new ConflictAppException(
        'INVALID_DELIVERY_OTP',
        'The OTP you entered is incorrect. Ask the customer for their delivery OTP.',
      );
    }

    const counts = [...Object.values(dto.deliveredQuantity), ...Object.values(dto.collectedEmpties ?? {})];
    if (counts.some((qty) => !Number.isInteger(qty) || qty < 0)) {
      throw new ConflictAppException(
        'INVALID_CYLINDER_QUANTITY',
        'Enter whole numbers for the cylinder sizes your agency sells.',
      );
    }

    // From here on `order` is the order as the customer now wants it.
    const { order, extra } = await this.addExtra(agencyId, placed, dto.deliveredQuantity);
    const hasExtra = Object.keys(extra).length > 0;

    // If no method is chosen, it goes on udhar rather than being dropped.
    const payments = (dto.payments ?? (dto.payment ? [dto.payment] : [])).map((payment) => ({
      ...payment,
      method: payment.method ?? PaymentMethod.CREDIT,
    }));
    const due = toPaisa(Math.max(0, order.totalAmount - order.amountCollected));
    const paidNow = sumAmounts(payments);
    if (paidNow > due) {
      throw new ConflictAppException(
        'PAYMENT_EXCEEDS_DUE',
        `This is more than what is left to pay on the order (${rupees(due)}).`,
      );
    }

    // Cylinders handed over that no earlier payment covers must come with a
    // payment, as money or as udhar. Otherwise the sale is written down nowhere.
    const handedOver = Object.values(dto.deliveredQuantity).some((qty) => qty > 0);
    if (
      handedOver &&
      paidNow === 0 &&
      order.amountCollected < this.billAfterVisit(order, dto.deliveredQuantity)
    ) {
      throw new ConflictAppException(
        'DELIVERY_PAYMENT_REQUIRED',
        'Enter what the customer paid or what goes on udhar.',
      );
    }

    const extraNote = hasExtra
      ? ` ${describeCylinders(extra)} more than ordered. The bill is now ${rupees(order.totalAmount)}.`
      : '';
    let fullyDelivered = false;
    let exceededCreditLimit = false;
    const updated = await this.unitOfWork.runInTransaction(async (ctx) => {
      const agent = await this.usersService.findByIdOrThrow(deliveryAgentUserId, ctx);
      const consumer = await this.usersService.findByIdOrThrow(order.consumer, ctx);
      // The sums above came from a read before this transaction.
      const current = await this.orders.findById(orderId, ctx);
      if (
        current?.status !== order.status ||
        current.amountCollected !== order.amountCollected ||
        current.deliveryOtp !== order.deliveryOtp
      ) {
        throw new ConflictAppException('ORDER_CHANGED', 'This order just changed. Open it again and retry.');
      }
      const split = this.takeFromAdvance(payments, consumer.udharBalanceCache);
      if (split.some((payment) => payment.method === PaymentMethod.CREDIT)) {
        await this.agenciesService.assertUdharAllowed(agencyId);
      }
      const agentFilled = { ...agent.filledInventory };
      const agentEmpty = { ...agent.emptyInventory };
      const consumerEmpty = { ...consumer.emptyInventory };
      const consumerFilled = { ...consumer.filledInventory };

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

      if (hasExtra) {
        const loaded = await this.orders.listLoadedQuantities(agencyId, deliveryAgentUserId, ctx);
        for (const [type, qty] of Object.entries(extra)) {
          const spare = spareOnTruck(agentFilled, loaded, type);
          if (qty > spare) {
            throw new ConflictAppException(
              'INSUFFICIENT_TRUCK_INVENTORY',
              `You have ${spare} spare × ${type}kg. The rest is for your loaded orders.`,
            );
          }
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
      const quantity = { ...order.quantity };
      for (const [type, qty] of Object.entries(dto.deliveredQuantity)) {
        agentFilled[type] = (agentFilled[type] ?? 0) - qty;
        consumerEmpty[type] = (consumerEmpty[type] ?? 0) + qty;
        quantity[type] = (quantity[type] ?? 0) - qty;
      }
      for (const [type, qty] of Object.entries(dto.collectedEmpties ?? {})) {
        if (qty <= 0) continue;
        // Only what they held before this visit: the cylinders just handed
        // over are full. More than the record goes through a pickup request
        // or an admin's correction (register D-21).
        const heldBefore = (consumer.emptyInventory?.[type] ?? 0) + (consumer.filledInventory?.[type] ?? 0);
        if (qty > heldBefore) {
          throw new ConflictAppException(
            'INSUFFICIENT_CUSTOMER_EMPTIES',
            `This customer has ${heldBefore} × ${type}kg on record. Ask your agency to correct the count to collect more.`,
          );
        }
        const fromEmpty = Math.min(qty, consumerEmpty[type] ?? 0);
        consumerEmpty[type] = (consumerEmpty[type] ?? 0) - fromEmpty;
        if (qty > fromEmpty) consumerFilled[type] = (consumerFilled[type] ?? 0) - (qty - fromEmpty);
        agentEmpty[type] = (agentEmpty[type] ?? 0) + qty;
      }
      await this.usersService.setInventory(
        deliveryAgentUserId,
        { filledInventory: agentFilled, emptyInventory: agentEmpty },
        ctx,
      );
      await this.usersService.setInventory(
        order.consumer,
        { emptyInventory: consumerEmpty, filledInventory: consumerFilled },
        ctx,
      );

      await this.cylinderTransactions.create(
        {
          agencyId,
          orderId: order._id,
          type: CylinderMovementType.DROP,
          from: deliveryAgentUserId,
          to: order.consumer,
          cylinders: dto.deliveredQuantity,
        },
        ctx,
      );
      if (dto.collectedEmpties && Object.keys(dto.collectedEmpties).length > 0) {
        await this.cylinderTransactions.create(
          {
            agencyId,
            orderId: order._id,
            type: CylinderMovementType.PICKUP,
            from: order.consumer,
            to: deliveryAgentUserId,
            cylinders: dto.collectedEmpties,
          },
          ctx,
        );
      }

      // Payment is deliberately decoupled from delivered *quantity*: a customer
      // can pay for the whole order on a visit that brings only part of it.
      const patch: Partial<OrderRecord> = { quantity, completionRequest: null };
      if (hasExtra) {
        patch.originQuantity = order.originQuantity;
        patch.totalAmount = order.totalAmount;
      }
      if (paidNow > 0 || hasExtra) {
        patch.amountCollected = toPaisa(order.amountCollected + paidNow);
        patch.amountRemaining = toPaisa(due - paidNow);
        patch.paymentStatus =
          patch.amountRemaining === 0
            ? PaymentStatus.PAID
            : patch.amountCollected > 0
              ? PaymentStatus.PARTIAL_PAID
              : PaymentStatus.UNPAID;
        // Never blocked by the udhar limit (see chargeOrderToCredit): a real
        // delivery isn't held up. Closing the order is, see verifyAdmin.
        exceededCreditLimit = await this.recordPayments(
          agencyId,
          order,
          split,
          deliveryAgentUserId,
          null,
          ctx,
        );
      }

      fullyDelivered = Object.values(quantity).every((v) => v === 0);
      patch.status = fullyDelivered ? OrderStatus.DELIVERED : OrderStatus.PARTIAL_DELIVERY;
      // A partial delivery means the agent will be back for another visit —
      // that needs its own fresh OTP so the one just used can't be reused.
      // Nothing left to protect once the order is fully delivered.
      patch.deliveryOtp = fullyDelivered ? null : this.generateOtp();
      patch.restNotNeeded = !fullyDelivered && dto.restNotNeeded === true;
      const result = (await this.orders.update(orderId, patch, ctx))!;

      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: fullyDelivered ? OrderEventType.DELIVERED : OrderEventType.PARTIAL_DELIVERY,
          actorId: deliveryAgentUserId,
          note: extraNote.trim() || undefined,
          metadata: {
            deliveredQuantity: dto.deliveredQuantity,
            ...(hasExtra ? { extraQuantity: extra } : {}),
            collectedEmpties: dto.collectedEmpties ?? {},
            ...(patch.restNotNeeded ? { restNotNeeded: true } : {}),
          },
        },
        ctx,
      );

      return result;
    });

    await this.notificationsService.create({
      agencyId,
      recipientId: order.consumer.toString(),
      type: NotificationType.DELIVERY_COMPLETED,
      title: fullyDelivered ? 'Delivery completed' : 'Partial delivery completed',
      message:
        (fullyDelivered
          ? 'Your order has been delivered — please confirm you received it.'
          : 'Part of your order was delivered — the rest is still pending.') + extraNote,
      relatedOrderId: order._id,
    });
    if (hasExtra) {
      await this.notifyAdmins(agencyId, {
        type: NotificationType.GENERAL,
        title: 'Customer took extra cylinders',
        message: `Order #${orderId.slice(-6).toUpperCase()}:${extraNote}`,
        relatedOrderId: order._id,
        relatedCustomerId: order.consumer.toString(),
      });
    }
    if (updated.restNotNeeded) {
      await this.notifyAdmins(agencyId, {
        type: NotificationType.GENERAL,
        title: 'Order can be completed',
        message: `The customer does not need the rest of order #${order._id.toString().slice(-6).toUpperCase()}. Complete it with what was delivered.`,
        relatedOrderId: order._id,
        relatedCustomerId: order.consumer.toString(),
      });
    }
    if (paidNow > 0) {
      await this.notifyAdmins(agencyId, {
        type: NotificationType.PAYMENT_RECEIVED,
        title: 'Payment recorded',
        message: `${this.describePayments(payments)} recorded on order #${orderId.slice(-6).toUpperCase()}.`,
        relatedOrderId: order._id,
        relatedCustomerId: order.consumer.toString(),
      });
    }
    if (exceededCreditLimit) {
      const alert = {
        type: NotificationType.CREDIT_LIMIT_EXCEEDED,
        title: 'Udhar limit exceeded',
        message:
          'This order pushed the customer past their udhar limit — it cannot be completed until resolved.',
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

    return this.stripOtpForAgent(updated);
  }

  /**
   * The customer wants more than was still to be delivered: the order and its
   * bill grow by that much, at the price they were quoted. Only sizes that are
   * on the order, and only when the owner allows it (`agentsCanSellExtra`).
   */
  private async addExtra(agencyId: string, order: OrderRecord, giving: Record<string, number>) {
    const extra: Record<string, number> = {};
    for (const [type, qty] of Object.entries(giving)) {
      const over = qty - (order.quantity[type] ?? 0);
      if (over > 0) extra[type] = over;
    }
    if (Object.keys(extra).length === 0) return { order, extra };

    const { agentsCanSellExtra } = await this.permissionsOf(agencyId, order.deliveryAgent!.toString());
    const isOnOrder = Object.keys(extra).every((type) => (order.originQuantity[type] ?? 0) > 0);
    if (!agentsCanSellExtra || !isOnOrder) {
      throw new ConflictAppException(
        'DELIVERED_EXCEEDS_REMAINING',
        `More than what is left to deliver on this order: ${describeCylinders(extra)}.`,
      );
    }
    const quantity = { ...order.quantity };
    const originQuantity = { ...order.originQuantity };
    for (const [type, qty] of Object.entries(extra)) {
      quantity[type] = (quantity[type] ?? 0) + qty;
      originQuantity[type] += qty;
    }
    const totalAmount = toPaisa(order.totalAmount + this.priceDelivered(order, extra));
    return { order: { ...order, quantity, originQuantity, totalAmount }, extra };
  }

  /** Consumer confirms they actually received the delivery — step 1 of 2 before an order can close. */
  async verifyCustomer(agencyId: string, orderId: string, consumerUserId: string) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.consumer.toString() !== consumerUserId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    if (order.status !== OrderStatus.DELIVERED) {
      throw new ConflictAppException(
        'ORDER_NOT_YET_DELIVERED',
        'This order has not been fully delivered yet.',
      );
    }
    if (!order.customerVerifiedAt) {
      const updated = (await this.orders.update(orderId, { customerVerifiedAt: new Date() }))!;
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
      return updated;
    }
    return order;
  }

  /**
   * Admin's final reconciliation step — step 2 of 2. Does NOT require the
   * customer to have verified first (that's informational only, shown to
   * admin as context); it DOES require the customer's udhar balance to be
   * within their limit, applying any pending overpayment-as-repayment first
   * so a repayment that brings them back under the limit still counts.
   * What the order still owes is settled first, see settleDue.
   */
  async verifyAdmin(
    agencyId: string,
    orderId: string,
    adminUserId: string,
    actor?: AuthenticatedUser,
    bypassApprovalGate = false,
    settlement?: Settlement,
  ) {
    if (actor) await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.COMPLETE_DELIVERY);
    const found = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (found.status !== OrderStatus.DELIVERED) {
      throw new ConflictAppException(
        'ORDER_NOT_YET_DELIVERED',
        'This order has not been fully delivered yet.',
      );
    }
    if (found.adminVerifiedAt) return found;
    this.assertSettlementFits(found.amountRemaining, settlement);

    if (actor?.role === Role.MANAGER && !bypassApprovalGate) {
      const requiresApproval = await this.usersService.managerActionRequiresApproval(
        actor,
        ManagerPermissionKey.COMPLETE_DELIVERY,
      );
      if (requiresApproval) {
        const pending = await this.usersService.enqueueManagerAction({
          agencyId,
          manager: actor,
          permission: ManagerPermissionKey.COMPLETE_DELIVERY,
          targetType: 'order',
          targetId: orderId,
          summary: `Complete delivery for order #${orderId.slice(-6).toUpperCase()}${this.settlementSummary(settlement)}`,
          payload: { orderId, adminUserId, settlement: settlement ?? null },
        });
        return { pending: true as const, pendingActionId: pending._id };
      }
    }

    const updated = await this.closeDelivered(agencyId, orderId, { userId: adminUserId }, settlement);
    if (found.completionRequest && found.deliveryAgent) {
      await this.notificationsService.create({
        agencyId,
        recipientId: found.deliveryAgent.toString(),
        type: NotificationType.GENERAL,
        title: 'Order completed',
        message: `Your agency completed order #${orderId.slice(-6).toUpperCase()}.`,
        relatedOrderId: found._id,
      });
    }

    if (actor?.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId,
        actor,
        permission: ManagerPermissionKey.COMPLETE_DELIVERY,
        targetType: 'order',
        targetId: orderId,
        summary: `Completed delivery for order #${orderId.slice(-6).toUpperCase()}`,
      });
    }
    return updated;
  }

  /** Closes a fully delivered order: settles the money, issues the invoice, tells the customer. */
  private async closeDelivered(agencyId: string, orderId: string, closer: Closer, settlement?: Settlement) {
    const { updated, settled: closing } = await this.unitOfWork.runInTransaction(async (ctx) => {
      // Re-read inside the transaction: two people closing the order at the
      // same moment must not charge the customer twice.
      const order = await this.orders.findById(orderId, ctx);
      if (order?.status !== OrderStatus.DELIVERED) {
        throw new ConflictAppException('ORDER_ALREADY_CLOSED', 'This order is already closed.');
      }
      if (closer.isAgent) this.assertAgentCanClose(order, closer.userId);
      const settled = await this.settleDue(agencyId, order, order, settlement, closer, ctx);

      let pendingRepaymentAmount = order.pendingRepaymentAmount;
      if (pendingRepaymentAmount > 0) {
        await this.ledgerService.recordRepayment(
          {
            agencyId,
            customerId: order.consumer.toString(),
            amount: pendingRepaymentAmount,
            note: `Overpayment on order #${order._id.toString().slice(-6).toUpperCase()} applied as repayment`,
            createdBy: closer.userId,
            relatedOrderId: order._id,
          },
          ctx,
        );
        pendingRepaymentAmount = 0;
      }

      const consumer = await this.usersService.findByIdOrThrow(order.consumer, ctx);
      this.assertWithinUdharLimit(consumer, closer);

      const result = (await this.orders.update(
        orderId,
        {
          ...settled.money,
          pendingRepaymentAmount,
          adminVerifiedAt: new Date(),
          completionRequest: null,
          status: OrderStatus.COMPLETED,
          isDone: true,
        },
        ctx,
      ))!;

      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: closer.isAgent ? OrderEventType.COMPLETED_BY_AGENT : OrderEventType.ADMIN_VERIFIED,
          actorId: closer.userId,
        },
        ctx,
      );
      await this.taxInvoices.issueIfPossible(agencyId, result, ctx);
      return { updated: result, settled };
    });

    await this.notificationsService.create({
      agencyId,
      recipientId: updated.consumer.toString(),
      type: NotificationType.ORDER_COMPLETED,
      title: 'Order completed',
      message: `Your order has been verified and completed.${this.settledNotice(closing)}`,
      relatedOrderId: updated._id,
    });
    return updated;
  }

  /**
   * The agent closes their own order, fully or part delivered. What the setting
   * agentCompleteMode says: not at all, by asking the office, or alone. The
   * cylinders not given stay on the truck until the agent returns them.
   */
  async completeByAgent(agencyId: string, orderId: string, agentId: string, dto: CompleteByAgentDto) {
    const { agentCompleteMode: mode } = await this.permissionsOf(agencyId, agentId);
    if (mode === 'off') {
      throw new ConflictAppException(
        'AGENT_COMPLETE_NOT_ALLOWED',
        'Your agency completes the orders. You do not need to do anything.',
      );
    }
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    this.assertAgentCanClose(order, agentId);
    const isShort = order.status === OrderStatus.PARTIAL_DELIVERY;
    const { reason, settlements } = dto;
    if (isShort && !reason) {
      throw new ConflictAppException('CLOSE_REASON_REQUIRED', 'Choose why the rest is not being delivered.');
    }
    if (mode === 'approval') {
      return this.askToComplete(agencyId, orderId, agentId, isShort ? reason! : null, settlements);
    }

    const closer = { userId: agentId, isAgent: true };
    const closed = isShort
      ? await this.closePartial(agencyId, orderId, closer, { reason: reason!, settlements })
      : await this.closeDelivered(agencyId, orderId, closer, settlements);
    const agent = await this.usersService.findByIdOrThrow(agentId);
    await this.notifyAdmins(agencyId, {
      type: NotificationType.GENERAL,
      title: 'Agent completed an order',
      message: `${agent.name} completed order #${orderId.slice(-6).toUpperCase()}${isShort ? ' with fewer cylinders' : ''}.`,
      relatedOrderId: closed._id,
      relatedCustomerId: closed.consumer.toString(),
    });
    return this.stripOtpForAgent(closed);
  }

  /**
   * Money the agent took now is recorded at once: it is in their hands whatever
   * the office answers. Only the closing waits. The office approves by
   * completing the order the usual way, or calls rejectCompletion.
   */
  private async askToComplete(
    agencyId: string,
    orderId: string,
    agentId: string,
    reason: string | null,
    settlement: Settlement | undefined,
  ) {
    const updated = await this.unitOfWork.runInTransaction(async (ctx) => {
      const order = await this.orders.findById(orderId, ctx);
      if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
      this.assertAgentCanClose(order, agentId);
      const isShort = order.status === OrderStatus.PARTIAL_DELIVERY;
      if (isShort !== (reason !== null)) {
        throw new ConflictAppException('ORDER_CHANGED', 'This order just changed. Open it again and retry.');
      }
      if (order.completionRequest?.status === 'pending') {
        throw new ConflictAppException(
          'COMPLETION_ALREADY_ASKED',
          'You already asked. Wait for your agency.',
        );
      }
      const bill = isShort ? this.billAfterVisit(order, {}) : order.totalAmount;
      this.assertSettlementFits(toPaisa(Math.max(0, bill - order.amountCollected)), settlement);
      const patch: Partial<OrderRecord> = {
        completionRequest: { status: 'pending', reason, at: new Date() },
        // Frees the agent for the next delivery and the cylinders for other orders.
        restNotNeeded: isShort,
      };
      const paid = asList(settlement);
      if (paid.length > 0) {
        await this.recordPayments(agencyId, order, paid, agentId, null, ctx);
        patch.amountCollected = toPaisa(order.amountCollected + sumAmounts(paid));
        patch.amountRemaining = toPaisa(Math.max(0, order.totalAmount - patch.amountCollected));
        patch.paymentStatus = patch.amountRemaining === 0 ? PaymentStatus.PAID : PaymentStatus.PARTIAL_PAID;
      }
      const result = (await this.orders.update(orderId, patch, ctx))!;
      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: OrderEventType.COMPLETION_REQUESTED,
          actorId: agentId,
          metadata: reason ? { reason } : undefined,
        },
        ctx,
      );
      return result;
    });
    const agent = await this.usersService.findByIdOrThrow(agentId);
    await this.notifyAdmins(agencyId, {
      type: NotificationType.GENERAL,
      title: 'Agent asks to complete an order',
      message: `${agent.name} asks you to complete order #${orderId.slice(-6).toUpperCase()}${reason ? ' with fewer cylinders' : ''}.`,
      relatedOrderId: updated._id,
      requestRef: requestRef('completion', orderId),
      relatedCustomerId: updated.consumer.toString(),
    });
    return this.stripOtpForAgent(updated);
  }

  /** The office says no: a part-delivered order goes on, and the agent may ask again. */
  async rejectCompletion(agencyId: string, orderId: string, actor: AuthenticatedUser) {
    await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.COMPLETE_DELIVERY);
    await this.findByIdScopedOrThrow(orderId, agencyId);
    const updated = await this.unitOfWork.runInTransaction(async (ctx) => {
      const order = await this.orders.findById(orderId, ctx);
      if (order?.completionRequest?.status !== 'pending') {
        throw new ConflictAppException('COMPLETION_REQUEST_CLOSED', 'This request is no longer open.');
      }
      const result = (await this.orders.update(
        orderId,
        { completionRequest: { ...order.completionRequest, status: 'rejected' }, restNotNeeded: false },
        ctx,
      ))!;
      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: OrderEventType.COMPLETION_REJECTED,
          actorId: actor.userId as string,
        },
        ctx,
      );
      return result;
    });
    if (updated.deliveryAgent) {
      const isShort = updated.status === OrderStatus.PARTIAL_DELIVERY;
      await this.notificationsService.create({
        agencyId,
        recipientId: updated.deliveryAgent.toString(),
        type: NotificationType.GENERAL,
        title: 'Order not completed yet',
        message: `Your agency did not complete order #${orderId.slice(-6).toUpperCase()}.${isShort ? ' Deliver the rest, or ask again.' : ''}`,
        relatedOrderId: updated._id,
      });
    }
    return updated;
  }

  private assertAgentCanClose(order: OrderRecord, agentId: string): void {
    if (order.deliveryAgent?.toString() !== agentId) {
      throw new ConflictAppException('NOT_ASSIGNED_TO_YOU', 'This order is not assigned to you.');
    }
    if (![OrderStatus.DELIVERED, OrderStatus.PARTIAL_DELIVERY].includes(order.status)) {
      throw new ConflictAppException('ORDER_NOT_YET_DELIVERED', 'This order has not been delivered yet.');
    }
  }

  /** An agent is not told what the customer owes. */
  private assertWithinUdharLimit(
    customer: { udharBalanceCache?: number; udharLimit?: number | null },
    closer: Closer,
  ): void {
    if (customer.udharLimit == null || (customer.udharBalanceCache ?? 0) <= customer.udharLimit) return;
    if (closer.isAgent) {
      throw new ConflictAppException(
        'UDHAR_LIMIT_BLOCKS_AGENT',
        'The customer is over their udhar limit. Take a payment now, or let your agency complete the order.',
      );
    }
    throw new ConflictAppException(
      'UDHAR_LIMIT_EXCEEDED_BLOCKS_COMPLETION',
      `This customer's udhar balance (${customer.udharBalanceCache}) is over their limit (${customer.udharLimit}). Raise the limit or have them repay before completing this order.`,
    );
  }

  private assertSettlementFits(due: number, settlement?: Settlement): void {
    if (sumAmounts(asList(settlement)) > due) {
      throw new ConflictAppException(
        'SETTLEMENT_EXCEEDS_DUE',
        'This is more than what is left to pay on the order.',
      );
    }
  }

  /**
   * An order never closes with money left on it that no khata shows. What the
   * office took now is recorded as payments. The rest comes from what the
   * customer paid ahead, and then goes to their udhar. An agency without udhar
   * has no khata to put it in, so there the rest stays unpaid on the order.
   * `bill` is what the order costs and has collected at the moment of closing.
   */
  private async settleDue(
    agencyId: string,
    order: Pick<OrderRecord, '_id' | 'consumer'>,
    bill: Pick<OrderRecord, 'totalAmount' | 'amountCollected'>,
    settlement: Settlement | undefined,
    closer: Closer,
    ctx: TransactionContext,
  ) {
    const due = toPaisa(Math.max(0, bill.totalAmount - bill.amountCollected));
    this.assertSettlementFits(due, settlement);
    const paid = asList(settlement);
    const rest = toPaisa(due - sumAmounts(paid));

    let khata: { amount: number; method: PaymentMethod }[] = [];
    if (rest > 0) {
      const customer = await this.usersService.findByIdOrThrow(order.consumer, ctx);
      khata = this.takeFromAdvance(
        [{ amount: rest, method: PaymentMethod.CREDIT }],
        customer.udharBalanceCache,
      );
      if (await this.agenciesService.isSwitchedOff(agencyId, 'udharManagement')) {
        khata = khata.filter((payment) => payment.method !== PaymentMethod.CREDIT);
      }
    }
    // Cash an agent takes while closing is in the agent's hands, to be counted at day close.
    const cashHandover = closer.isAgent ? null : OFFICE_CASH;
    await this.recordPayments(agencyId, order, [...paid, ...khata], closer.userId, cashHandover, ctx);

    const amountRemaining = toPaisa(rest - sumAmounts(khata));
    const amountCollected = toPaisa(bill.totalAmount - amountRemaining);
    return {
      movedToUdhar: sumAmounts(khata.filter((payment) => payment.method === PaymentMethod.CREDIT)),
      usedAdvance: sumAmounts(khata.filter((payment) => payment.method === PaymentMethod.ADVANCE)),
      money: {
        amountCollected,
        amountRemaining,
        paymentStatus:
          amountRemaining === 0
            ? PaymentStatus.PAID
            : amountCollected > 0
              ? PaymentStatus.PARTIAL_PAID
              : PaymentStatus.UNPAID,
      },
    };
  }

  /** Nobody goes on udhar while the agency still holds their money (a balance below zero). */
  private takeFromAdvance<T extends { amount: number; method: PaymentMethod }>(
    payments: T[],
    balance: number | undefined,
  ): (Omit<T, 'method'> & { method: PaymentMethod })[] {
    let advance = toPaisa(Math.max(0, -(balance ?? 0)));
    return payments.flatMap((payment) => {
      if (payment.method !== PaymentMethod.CREDIT || advance <= 0) return [payment];
      const used = Math.min(advance, payment.amount);
      const rest = toPaisa(payment.amount - used);
      advance = toPaisa(advance - used);
      return [
        { ...payment, amount: used, method: PaymentMethod.ADVANCE },
        ...(rest > 0 ? [{ ...payment, amount: rest }] : []),
      ];
    });
  }

  /**
   * Writes payments to the order, its timeline and the customer's khata.
   * `cashHandover` says who holds the cash: null for the agent, OFFICE_CASH for
   * the office. Returns whether the customer is now over their udhar limit.
   */
  private async recordPayments(
    agencyId: string,
    order: Pick<OrderRecord, '_id' | 'consumer'>,
    payments: { amount: number; method: PaymentMethod; receiptNumber?: string }[],
    actorId: string,
    cashHandover: string | null,
    ctx: TransactionContext,
  ): Promise<boolean> {
    let overLimit = false;
    const now = Date.now();
    for (const [index, { amount, method, receiptNumber }] of payments.entries()) {
      await this.orders.addPayment(
        order._id,
        {
          amount,
          method,
          receiptNumber,
          // The payments list tells the payments of one order apart by their time.
          collectedAt: new Date(now + index),
          collectedBy: actorId,
          handover: method === PaymentMethod.CASH ? cashHandover : null,
        },
        ctx,
      );
      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: OrderEventType.PAYMENT_RECORDED,
          actorId,
          note: `${method} — ${amount}`,
          metadata: { method, amount },
        },
        ctx,
      );
      const charge = {
        agencyId,
        customerId: order.consumer.toString(),
        amount,
        orderId: order._id.toString(),
        createdBy: actorId,
      };
      // These must join this transaction: two sessions writing the same
      // customer document at once deadlock.
      if (method === PaymentMethod.ADVANCE) await this.ledgerService.useAdvance(charge, ctx);
      if (method === PaymentMethod.CREDIT) {
        const result = await this.ledgerService.chargeOrderToCredit(charge, ctx);
        overLimit = result?.exceededLimit ?? false;
      }
    }
    return overLimit;
  }

  private describePayments(payments: Pick<PaymentInputDto, 'amount' | 'method'>[]): string {
    return payments.map(({ amount, method }) => `${rupees(amount)} ${method}`).join(' + ');
  }

  /** So the owner sees the money before approving a manager's request. */
  private settlementSummary(settlement?: Settlement): string {
    return asList(settlement)
      .map(({ amount, method }) => `, ${rupees(amount)} received by ${method}`)
      .join('');
  }

  private settledNotice(settled: {
    movedToUdhar: number;
    usedAdvance: number;
    addedToKhata?: number;
  }): string {
    const { movedToUdhar, usedAdvance, addedToKhata = 0 } = settled;
    return [
      addedToKhata > 0 && ` ${rupees(addedToKhata)} was credited to your khata.`,
      usedAdvance > 0 && ` ${rupees(usedAdvance)} was paid from your advance.`,
      movedToUdhar > 0 && ` ${rupees(movedToUdhar)} was added to your udhar.`,
    ]
      .filter(Boolean)
      .join('');
  }

  private hasDeliveredAny(order: Pick<OrderRecord, 'originQuantity' | 'quantity'>): boolean {
    return Object.entries(order.originQuantity).some(([type, qty]) => qty > (order.quantity[type] ?? 0));
  }

  /**
   * What one cylinder of this order costs, as quoted to the customer. Orders
   * placed before unitPrices existed: still exact if only one size was ordered,
   * otherwise there's no honest way to split the total, so null.
   */
  unitPriceOf(order: OrderRecord, type: string): number | null {
    const quoted = order.unitPrices?.[type];
    if (quoted != null) return quoted;
    const orderedTypes = Object.entries(order.originQuantity).filter(([, qty]) => qty > 0);
    return orderedTypes.length === 1 ? order.totalAmount / orderedTypes[0][1] : null;
  }

  /** The bill for everything handed over once this visit is saved. The whole bill if a price isn't known. */
  private billAfterVisit(order: OrderRecord, givenNow: Record<string, number>): number {
    let bill = 0;
    for (const [type, ordered] of Object.entries(order.originQuantity)) {
      const given = ordered - (order.quantity[type] ?? 0) + (givenNow[type] ?? 0);
      if (given <= 0) continue;
      const price = this.unitPriceOf(order, type);
      if (price == null) return order.totalAmount;
      bill += price * given;
    }
    return toPaisa(bill);
  }

  /** The bill for a subset of an order, at the prices the customer was quoted. */
  private priceDelivered(order: OrderRecord, delivered: Record<string, number>): number {
    return Object.entries(delivered).reduce((sum, [type, qty]) => {
      const price = this.unitPriceOf(order, type);
      if (price == null) {
        throw new ConflictAppException(
          'ORDER_HAS_NO_UNIT_PRICES',
          'This older order has no price per cylinder, so its bill cannot be recalculated.',
        );
      }
      return sum + price * qty;
    }, 0);
  }

  /**
   * Admin (or a manager with COMPLETE_DELIVERY) closes a part-delivered
   * order with what was actually handed over, e.g. 8 of 10. The bill drops
   * to the delivered cylinders, and anything collected or charged beyond
   * that goes back to the customer's udhar balance; what is still owed is
   * settled the same way as in verifyAdmin. The undelivered
   * cylinders stay in the agent's truck pool unless `returnToWarehouse`.
   * Same udhar-limit rule as verifyAdmin.
   */
  async completePartial(
    agencyId: string,
    orderId: string,
    actor: AuthenticatedUser,
    dto: CompletePartialDto,
    bypassApprovalGate = false,
  ) {
    await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.COMPLETE_DELIVERY);
    const found = await this.findByIdScopedOrThrow(orderId, agencyId);
    this.assertClosableShort(found);
    const shortId = orderId.slice(-6).toUpperCase();
    const settlement = dto.settlements ?? dto.settlement;

    if (actor.role === Role.MANAGER && !bypassApprovalGate) {
      const requiresApproval = await this.usersService.managerActionRequiresApproval(
        actor,
        ManagerPermissionKey.COMPLETE_DELIVERY,
      );
      if (requiresApproval) {
        const pending = await this.usersService.enqueueManagerAction({
          agencyId,
          manager: actor,
          permission: ManagerPermissionKey.COMPLETE_DELIVERY,
          targetType: 'order',
          targetId: orderId,
          summary: `Complete part-delivered order #${shortId}${this.settlementSummary(settlement)}`,
          payload: {
            orderId,
            completePartial: {
              reason: dto.reason,
              note: dto.note ?? null,
              returnToWarehouse: dto.returnToWarehouse ?? false,
              settlements: settlement && asList(settlement),
            },
          },
        });
        return { pending: true as const, pendingActionId: pending._id };
      }
    }

    const updated = await this.closePartial(agencyId, orderId, { userId: actor.userId as string }, dto);
    if (updated.deliveryAgent) {
      await this.notificationsService.create({
        agencyId,
        recipientId: updated.deliveryAgent.toString(),
        type: NotificationType.GENERAL,
        title: 'Order completed',
        message: `Order #${shortId} is complete. The rest does not need to be delivered.`,
        relatedOrderId: updated._id,
      });
    }
    if (actor.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId,
        actor,
        permission: ManagerPermissionKey.COMPLETE_DELIVERY,
        targetType: 'order',
        targetId: orderId,
        summary: `Completed part-delivered order #${shortId}`,
      });
    }
    return updated;
  }

  private assertClosableShort(o: OrderRecord): void {
    // Part of it can be delivered in any of these: a second visit may have
    // failed, or another agent may be bringing the rest.
    const isOpen = [
      OrderStatus.ASSIGNED,
      OrderStatus.PICKED_UP,
      OrderStatus.IN_TRANSIT,
      OrderStatus.PARTIAL_DELIVERY,
    ].includes(o.status);
    if (!isOpen) {
      throw new ConflictAppException(
        'ORDER_NOT_PARTLY_DELIVERED',
        'Only a part-delivered order can be completed this way.',
      );
    }
    if (!this.hasDeliveredAny(o)) {
      throw new ConflictAppException(
        'NOTHING_DELIVERED',
        'No cylinders were delivered on this order. Cancel it instead.',
      );
    }
  }

  private async closePartial(agencyId: string, orderId: string, closer: Closer, dto: CompletePartialDto) {
    const shortId = orderId.slice(-6).toUpperCase();
    const settlement = dto.settlements ?? dto.settlement;
    let addedToKhata = 0;
    const { updated, settled: closing } = await this.unitOfWork.runInTransaction(async (ctx) => {
      // Re-read inside the transaction: money and stock are computed from
      // these fields, and the agent may have delivered more meanwhile.
      const order = await this.orders.findById(orderId, ctx);
      if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
      this.assertClosableShort(order);
      if (closer.isAgent) this.assertAgentCanClose(order, closer.userId);

      const undelivered: Record<string, number> = {};
      const delivered: Record<string, number> = {};
      for (const [type, ordered] of Object.entries(order.originQuantity)) {
        const left = order.quantity[type] ?? 0;
        if (left > 0) undelivered[type] = left;
        if (ordered - left > 0) delivered[type] = ordered - left;
      }

      const totalAmount = this.priceDelivered(order, delivered);
      const amountCollected = Math.min(order.amountCollected, totalAmount);
      const creditBack = toPaisa(order.amountCollected - amountCollected + order.pendingRepaymentAmount);
      addedToKhata = creditBack;
      if (creditBack > 0) {
        await this.ledgerService.recordRepayment(
          {
            agencyId,
            customerId: order.consumer.toString(),
            amount: creditBack,
            note: `Order #${shortId} completed with fewer cylinders`,
            createdBy: closer.userId,
            relatedOrderId: order._id,
          },
          ctx,
        );
      }
      const settled = await this.settleDue(
        agencyId,
        order,
        { totalAmount, amountCollected },
        settlement,
        closer,
        ctx,
      );

      const consumer = await this.usersService.findByIdOrThrow(order.consumer, ctx);
      this.assertWithinUdharLimit(consumer, closer);

      if (dto.returnToWarehouse && order.deliveryAgent) {
        const agentId = order.deliveryAgent.toString();
        const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
        const filledInventory = { ...agent.filledInventory };
        const others = await this.orders.listLoadedQuantities(agencyId, agentId, ctx, order._id);
        const returned: Record<string, number> = {};
        for (const [type, left] of Object.entries(undelivered)) {
          // The truck is a shared pool — the rest may already have gone to
          // another customer, so never return more than is really on it.
          const qty = Math.min(left, spareOnTruck(agent.filledInventory, others, type));
          if (qty <= 0) continue;
          returned[type] = qty;
          filledInventory[type] -= qty;
        }
        if (Object.keys(returned).length > 0) {
          await this.warehousesService.recordMovement({
            agencyId,
            warehouseId: order.sourceWarehouse.toString(),
            type: FactoryMovementType.ORDER_RETURN,
            changes: { filled: returned },
            recordedBy: closer.userId,
            relatedOrder: order._id.toString(),
            relatedAgent: agentId,
            ctx,
          });
          await this.usersService.setInventory(agentId, { filledInventory }, ctx);
        }
      }

      const now = new Date();
      const result = (await this.orders.update(
        orderId,
        {
          originQuantity: delivered,
          quantity: Object.fromEntries(Object.keys(delivered).map((type) => [type, 0])),
          totalAmount,
          ...settled.money,
          pendingRepaymentAmount: 0,
          status: OrderStatus.COMPLETED,
          isDone: true,
          adminVerifiedAt: now,
          deliveryOtp: null,
          restNotNeeded: false,
          completionRequest: null,
          closedShort: {
            orderedQuantity: order.originQuantity,
            orderedTotal: order.totalAmount,
            undeliveredQuantity: undelivered,
            reason: dto.reason,
            note: dto.note?.trim() || null,
            closedBy: closer.userId,
            closedAt: now,
          },
        },
        ctx,
      ))!;

      await this.logEvent(
        {
          agencyId,
          orderId: order._id,
          type: OrderEventType.COMPLETED_PARTIAL,
          actorId: closer.userId,
          metadata: { deliveredQuantity: delivered, undeliveredQuantity: undelivered, reason: dto.reason },
        },
        ctx,
      );
      await this.taxInvoices.issueIfPossible(agencyId, result, ctx);
      return { updated: result, settled };
    });

    await this.notificationsService.create({
      agencyId,
      recipientId: updated.consumer.toString(),
      type: NotificationType.ORDER_COMPLETED,
      title: 'Order completed',
      message: `Your order was completed with the cylinders you received. You are billed only for those.${this.settledNotice({ ...closing, addedToKhata })}`,
      relatedOrderId: updated._id,
    });
    return updated;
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
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const { data, total } = await this.orders.listPaymentsAggregate(agencyId, filters);
    return { data, total, page, limit };
  }

  /** Cash this agent holds: collected, and not yet counted in a day-close handover. */
  async getAgentCashInHand(agencyId: string, agentId: string) {
    const [held] = await this.orders.listUncountedCash(agencyId, agentId);
    return { cashInHand: held?.amount ?? 0 };
  }

  /**
   * Delivered-vs-collected cylinder totals for an agent's performance tab —
   * pulled from the CylinderTransaction audit trail (not OrderEvent), since
   * standalone empty-pickups (see collectEmptiesFromCustomer) never touch an
   * order at all and wouldn't show up there.
   */
  async getAgentCylinderStats(
    agencyId: string,
    agentId: string,
    filters: { from?: string; to?: string } = {},
  ) {
    const { delivered, collected } = await this.cylinderTransactions.getAgentStats(
      agencyId,
      agentId,
      filters,
    );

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
    const { data, total } = await this.orderEvents.listForActor(agencyId, agentId, filters);
    return { data, total, page, limit };
  }

  /** Until the agent loads it. From then on only the agency can cancel. */
  async cancelByCustomer(agencyId: string, orderId: string, consumerId: string, dto: CustomerCancelDto) {
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if (order.consumer.toString() !== consumerId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    const { customersCanCancel } = await this.permissionsOf(agencyId, consumerId);
    if (!customersCanCancel) {
      throw new ConflictAppException('CUSTOMER_CANCEL_OFF', 'Call your agency to cancel this order.');
    }
    // A part-delivered order can be waiting for a new agent to load the rest.
    const cancelled = this.hasDeliveredAny(order)
      ? null
      : await this.orders.cancelIfNotLoaded(orderId, agencyId, consumerId);
    if (!cancelled) {
      throw new ConflictAppException(
        'TOO_LATE_TO_CANCEL',
        'This order is already on its way or closed. Call your agency.',
      );
    }

    const reason = [CUSTOMER_CANCEL_TEXT[dto.reason], dto.note?.trim()].filter(Boolean).join(': ');
    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.CANCELLED,
      actorId: consumerId,
      note: reason,
      metadata: { byCustomer: true, reason: dto.reason },
    });
    const about = {
      type: NotificationType.GENERAL,
      title: 'The customer cancelled an order',
      message: `Order #${orderId.slice(-6).toUpperCase()}: ${reason}.`,
      relatedOrderId: order._id,
    };
    await this.notifyAdmins(agencyId, { ...about, relatedCustomerId: consumerId });
    if (cancelled.deliveryAgent) {
      await this.notificationsService.create({
        ...about,
        agencyId,
        recipientId: cancelled.deliveryAgent.toString(),
      });
    }
    return cancelled;
  }

  // `actor` is optional only so the existing admin-path Jest fixtures don't
  // all need updating — the controller (the only real caller) always passes
  // it. Never omit it from a new call site; without it a manager's
  // permission never gets checked.
  async cancel(
    agencyId: string,
    orderId: string,
    actorId: string,
    actor?: AuthenticatedUser,
    bypassApprovalGate = false,
    reason?: string,
    returnToWarehouse = true,
  ) {
    if (actor) await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.CANCEL_ORDER);
    const order = await this.findByIdScopedOrThrow(orderId, agencyId);
    if ([OrderStatus.DELIVERED, OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new ConflictAppException('ORDER_ALREADY_CLOSED', 'This order is already closed.');
    }
    // Cancelling would write off cylinders the customer already has (and may
    // have paid for). Those orders close through completePartial instead.
    if (order.status !== OrderStatus.PENDING && this.hasDeliveredAny(order)) {
      throw new ConflictAppException(
        'ORDER_PARTLY_DELIVERED',
        'Part of this order was already delivered. Complete it with the delivered quantity instead of cancelling.',
      );
    }

    if (actor?.role === Role.MANAGER && !bypassApprovalGate) {
      const requiresApproval = await this.usersService.managerActionRequiresApproval(
        actor,
        ManagerPermissionKey.CANCEL_ORDER,
      );
      if (requiresApproval) {
        const pending = await this.usersService.enqueueManagerAction({
          agencyId,
          manager: actor,
          permission: ManagerPermissionKey.CANCEL_ORDER,
          targetType: 'order',
          targetId: orderId,
          summary: `Cancel order #${orderId.slice(-6).toUpperCase()}`,
          payload: { orderId, actorId, reason: reason ?? null, returnToWarehouse },
        });
        return { pending: true as const, pendingActionId: pending._id };
      }
    }

    const stockWasTaken = [
      OrderStatus.PICKED_UP,
      OrderStatus.IN_TRANSIT,
      OrderStatus.PARTIAL_DELIVERY,
    ].includes(order.status);
    // Otherwise they stay on the truck as spare, and the agent returns them.
    if (stockWasTaken && order.deliveryAgent && returnToWarehouse) {
      await this.unitOfWork.runInTransaction(async (ctx) => {
        const agent = await this.usersService.findByIdOrThrow(order.deliveryAgent!, ctx);
        const others = await this.orders.listLoadedQuantities(
          agencyId,
          order.deliveryAgent!.toString(),
          ctx,
          order._id,
        );
        // An order can start with fewer cylinders on the truck than it needs,
        // so only what is really there for it goes back.
        const remaining: Record<string, number> = {};
        const filledInventory = { ...agent.filledInventory };
        for (const [type, qty] of Object.entries(order.quantity)) {
          const onTruck = Math.min(qty, spareOnTruck(agent.filledInventory, others, type));
          if (onTruck <= 0) continue;
          remaining[type] = onTruck;
          filledInventory[type] -= onTruck;
        }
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
        await this.usersService.setInventory(order.deliveryAgent!, { filledInventory }, ctx);
        await this.orders.update(orderId, { status: OrderStatus.CANCELLED }, ctx);
      });
    } else {
      await this.orders.update(orderId, { status: OrderStatus.CANCELLED });
    }

    await this.logEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.CANCELLED,
      actorId,
      note: reason?.trim() || undefined,
    });

    if (actor?.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId,
        actor,
        permission: ManagerPermissionKey.CANCEL_ORDER,
        targetType: 'order',
        targetId: orderId,
        summary: `Cancelled order #${orderId.slice(-6).toUpperCase()}`,
      });
    }
    return { ...order, status: OrderStatus.CANCELLED };
  }

  /** Orders without an agent, nearest first, or newest first for an agency without a location add-on. */
  async getNearbyOrders(agencyId: string, agentId: string) {
    // The add-ons that let an agent share a location. Without one there is no
    // distance to sort by, so the newest order comes first.
    const [hasLiveTracking, hasDeliveryPro] = await Promise.all([
      this.agenciesService.hasFeature(agencyId, 'liveTracking'),
      this.agenciesService.hasFeature(agencyId, 'deliveryPro'),
    ]);
    if (!hasLiveTracking && !hasDeliveryPro) {
      const newest = await this.orders.findUnassigned(agencyId, 'newest', 50);
      return newest.map((order) => ({ order: this.stripOtpForAgent(order), distanceKm: null }));
    }

    const agent = await this.usersService.findByIdOrThrow(agentId);
    const orders = await this.orders.findUnassigned(agencyId, 'oldest', 50);

    const agentLoc = agent.currentLocation;
    const withDistance = orders.map((order: any) => {
      const dest = order.consumer?.location;
      const distanceKm = agentLoc && dest ? haversineKm(agentLoc, dest) : null;
      return { order: this.stripOtpForAgent(order), distanceKm };
    });

    return sortByDistanceKm(withDistance, (item) => item.distanceKm);
  }

  /**
   * Delivery Pro's "nearest drop" — an agent's OWN already-assigned active
   * orders (not unassigned ones, see getNearbyOrders above), sorted by
   * straight-line distance from their current location. A proximity
   * indicator only, never a road route — the agent still picks (or takes
   * the top suggestion) and taps Navigate, which hands off to Google Maps.
   */
  async getActiveOrdersByProximity(agencyId: string, agentId: string) {
    await this.assertDeliveryProEnabled(agencyId);
    const agent = await this.usersService.findByIdOrThrow(agentId);
    const orders = await this.orders.listActiveForAgents(agencyId, [agentId]);

    const agentLoc = agent.currentLocation;
    const withDistance = orders.map((order: any) => {
      const dest = order.consumer?.location;
      const distanceKm = agentLoc && dest ? haversineKm(agentLoc, dest) : null;
      return { order: this.stripOtpForAgent(order), distanceKm };
    });

    return sortByDistanceKm(withDistance, (item) => item.distanceKm);
  }

  /**
   * Delivery Pro's "assisted assignment" — ranks available agents for a
   * pending order by distance + current workload (see AgentSuggestionService
   * for the scoring itself). The admin still makes the final call via the
   * existing assignDeliveryAgent(); this is advisory only.
   */
  async getAssignmentSuggestions(agencyId: string, orderId: string) {
    await this.assertDeliveryProEnabled(agencyId);
    const order = await this.orders.findByIdWithFullRelations(orderId);
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');

    const consumer = order.consumer as any;
    const customerLocation = consumer?.location ?? null;

    const agents = await this.usersService.listByAgency(agencyId, Role.DELIVERY_AGENT);
    const agentIds = agents.map((a) => a._id);
    const activeOrders = agentIds.length > 0 ? await this.orders.listActiveForAgents(agencyId, agentIds) : [];

    const activeByAgent = new Map<string, any[]>();
    for (const activeOrder of activeOrders) {
      const key = String(activeOrder.deliveryAgent);
      if (!activeByAgent.has(key)) activeByAgent.set(key, []);
      activeByAgent.get(key)!.push(activeOrder);
    }

    // Attendance-aware scoring only when Managing Pro is actually on for
    // this agency — otherwise `isWorkingToday` stays null (never tracked,
    // never penalized) rather than defaulting to "not working".
    const hasManagingPro = await this.agenciesService.hasFeature(agencyId, 'managingPro');
    const working = hasManagingPro ? await this.attendanceService.listClockedIn(agencyId) : null;

    const requiredQuantity: Record<string, number> = order.quantity ?? {};

    const inputs: AgentSuggestionInput[] = agents.map((agent) => {
      const active = activeByAgent.get(agent._id) ?? [];
      const cylindersAssigned = active.reduce(
        (sum, o) => sum + Object.values(o.quantity ?? {}).reduce((s: number, q: number) => s + q, 0),
        0,
      );
      const activeDelivery =
        active.length > 0
          ? { orderId: active[0]._id, customerName: (active[0].consumer as any)?.name ?? 'Customer' }
          : null;
      const hasRequiredStock = Object.entries(requiredQuantity).every(
        ([type, qty]) => (agent.filledInventory?.[type] ?? 0) >= qty,
      );
      return {
        agentId: agent._id,
        agentName: agent.name,
        agentPhone: agent.phone,
        isActive: agent.isActive,
        isAvailable: agent.isAvailable !== false,
        currentLocation: agent.currentLocation
          ? { lat: agent.currentLocation.lat, lng: agent.currentLocation.lng }
          : null,
        activeOrderCount: active.length,
        cylindersAssigned,
        activeDelivery,
        isWorkingToday: working ? working.has(agent._id) : null,
        hasRequiredStock,
      };
    });

    return {
      order: {
        _id: order._id,
        customerName: consumer?.name ?? 'Customer',
        quantity: order.quantity,
        customerLocation,
      },
      suggestions: this.agentSuggestionService.rank(customerLocation, inputs),
    };
  }

  /**
   * A delivery agent collecting cylinders from a customer once the customer
   * has approved the pickup request (see PickupRequestsService) — not tied
   * to a specific order. `requestedQuantities` (optional) is the customer's
   * own confirmed count per type from the approval dialog — always clamped
   * here to what they actually have, never trusted outright, since holdings
   * can shift between request and approval. Omitted entirely (or a type
   * missing from it), the full current holding of that type is taken, same
   * as before this parameter existed. The customer never tracks filled-vs-
   * empty, so a partial amount is drawn from empty stock first, then filled
   * only if the confirmed count exceeds what's empty. Returns exactly what
   * was collected (a type absent from the result means nothing was taken
   * for it, whether because the customer had none or confirmed zero).
   */
  async collectEmptiesFromCustomer(
    agencyId: string,
    agentId: string,
    customerId: string,
    cylinderTypes: string[],
    requestedQuantities: Record<string, number> | undefined,
    ctx: TransactionContext,
  ): Promise<Record<string, number>> {
    const customerCheck = await this.usersService.findByIdScopedOrThrow(customerId, agencyId);
    if (customerCheck.role !== Role.CONSUMER) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }

    const collected: Record<string, number> = {};
    const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
    const customer = await this.usersService.findByIdOrThrow(customerId, ctx);
    const agentEmpty = { ...agent.emptyInventory };
    const customerEmpty = { ...customer.emptyInventory };
    const customerFilled = { ...customer.filledInventory };

    for (const type of cylinderTypes) {
      const availableEmpty = customerEmpty[type] ?? 0;
      const availableFilled = customerFilled[type] ?? 0;
      const available = availableEmpty + availableFilled;
      if (available <= 0) continue;

      const requested = requestedQuantities?.[type];
      const qty = requested == null ? available : Math.min(Math.max(Math.trunc(requested), 0), available);
      if (qty <= 0) continue;

      const fromEmpty = Math.min(qty, availableEmpty);
      const fromFilled = qty - fromEmpty;
      customerEmpty[type] = availableEmpty - fromEmpty;
      customerFilled[type] = availableFilled - fromFilled;
      agentEmpty[type] = (agentEmpty[type] ?? 0) + qty;
      collected[type] = qty;
    }
    if (Object.keys(collected).length === 0) return collected;

    await this.usersService.setInventory(
      customerId,
      { emptyInventory: customerEmpty, filledInventory: customerFilled },
      ctx,
    );
    await this.usersService.setInventory(agentId, { emptyInventory: agentEmpty }, ctx);

    await this.cylinderTransactions.create(
      {
        agencyId,
        orderId: null,
        type: CylinderMovementType.PICKUP,
        from: customerId,
        to: agentId,
        cylinders: collected,
      },
      ctx,
    );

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
    await this.unitOfWork.runInTransaction((ctx) =>
      this.moveEmptiesToWarehouse(agencyId, agentId, warehouseId, quantities, agentId, ctx),
    );
    return this.usersService.findByIdOrThrow(agentId);
  }

  /** The one place empties go from a truck to a godown: the agent's own return, and day close. */
  async moveEmptiesToWarehouse(
    agencyId: string,
    agentId: string,
    warehouseId: string,
    quantities: Record<string, number>,
    recordedBy: string,
    ctx: TransactionContext,
  ) {
    const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
    const emptyInventory = { ...agent.emptyInventory };

    for (const [type, qty] of Object.entries(quantities)) {
      if (qty <= 0) continue;
      const onTruck = emptyInventory[type] ?? 0;
      if (qty > onTruck) {
        throw new ConflictAppException(
          'INSUFFICIENT_TRUCK_INVENTORY',
          `Only ${onTruck} × ${type}kg empties are on this truck — can't return ${qty}.`,
        );
      }
      emptyInventory[type] = onTruck - qty;
    }
    await this.usersService.setInventory(agentId, { emptyInventory }, ctx);

    await this.warehousesService.recordMovement({
      agencyId,
      warehouseId,
      type: FactoryMovementType.AGENT_EMPTY_RETURN,
      changes: { empty: quantities },
      recordedBy,
      relatedAgent: agentId,
      ctx,
    });
  }

  /** Filled cylinders taken without an order, to sell or to have ready. The owner allows it (`agentsCanLoadSpare`). */
  async loadSpare(
    agencyId: string,
    agentId: string,
    warehouseId: string,
    quantities: Record<string, number>,
  ) {
    const { agentsCanLoadSpare } = await this.permissionsOf(agencyId, agentId);
    if (!agentsCanLoadSpare) {
      throw new ForbiddenAppException(
        'SPARE_LOAD_NOT_ALLOWED',
        'Your agency does not let you load without an order.',
      );
    }
    const taking = await this.cleanQuantity(agencyId, quantities);
    if (Object.keys(taking).length === 0) {
      throw new ConflictAppException('INVALID_CYLINDER_QUANTITY', 'Enter how many cylinders you are taking.');
    }
    await this.unitOfWork.runInTransaction(async (ctx) => {
      const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
      await this.warehousesService.recordMovement({
        agencyId,
        warehouseId,
        type: FactoryMovementType.AGENT_SPARE_LOAD,
        changes: { filled: negateQuantities(taking) },
        recordedBy: agentId,
        relatedAgent: agentId,
        ctx,
      });
      const filledInventory = addQuantities(agent.filledInventory, taking);
      await this.usersService.setInventory(agentId, { filledInventory }, ctx);
    });
    return this.usersService.findByIdOrThrow(agentId);
  }

  /**
   * Spare filled cylinders going back to a warehouse. Only what is on the
   * truck beyond what its loaded orders still need can be returned.
   */
  async returnFilledToWarehouse(
    agencyId: string,
    agentId: string,
    warehouseId: string,
    quantities: Record<string, number>,
  ) {
    const returning = await this.cleanQuantity(agencyId, quantities);
    if (Object.keys(returning).length === 0) {
      throw new ConflictAppException(
        'INVALID_CYLINDER_QUANTITY',
        'Enter how many cylinders you are returning.',
      );
    }
    await this.unitOfWork.runInTransaction(async (ctx) => {
      const agent = await this.usersService.findByIdOrThrow(agentId, ctx);
      const loaded = await this.orders.listLoadedQuantities(agencyId, agentId, ctx);
      const filledInventory = { ...agent.filledInventory };
      for (const [type, qty] of Object.entries(returning)) {
        const spare = spareOnTruck(filledInventory, loaded, type);
        if (qty > spare) {
          throw new ConflictAppException(
            'INSUFFICIENT_TRUCK_INVENTORY',
            `You have ${spare} spare × ${type}kg. The rest is for your loaded orders.`,
          );
        }
        filledInventory[type] -= qty;
      }
      await this.usersService.setInventory(agentId, { filledInventory }, ctx);
      await this.warehousesService.recordMovement({
        agencyId,
        warehouseId,
        type: FactoryMovementType.AGENT_FILLED_RETURN,
        changes: { filled: returning },
        recordedBy: agentId,
        relatedAgent: agentId,
        ctx,
      });
    });
    return this.usersService.findByIdOrThrow(agentId);
  }

  /** Managing Pro's target-achievement tracking — see OrderRepository.countDeliveredForAgent. */
  countDeliveredForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number> {
    return this.orders.countDeliveredForAgent(agencyId, agentId, from, to);
  }

  sumDelivered(agencyId: string, from: Date, before: Date): Promise<{ orders: number; cylinders: number }> {
    return this.cylinderTransactions.sumDelivered(agencyId, from, before);
  }

  sumCollectedForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number> {
    return this.orders.sumCollectedForAgent(agencyId, agentId, from, to);
  }

  sumCylindersDeliveredForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number> {
    return this.orders.sumCylindersDeliveredForAgent(agencyId, agentId, from, to);
  }
}
