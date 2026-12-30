import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { Order, PaymentHistoryEntry } from '../schemas/order.schema';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../../common/enums/order-status.enum';

export type OrderRecord = Order & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface CreateOrderData {
  agencyId: string;
  consumerId: string;
  sourceWarehouseId: string;
  area?: string | null;
  quantity: Record<string, number>;
  originQuantity: Record<string, number>;
  unitPrices: Record<string, number>;
  totalAmount: number;
  amountRemaining: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryOtp: string | null;
  requestedSlot?: { windowStart: Date; windowEnd: Date } | null;
}

export interface ListOptions {
  page: number;
  limit: number;
}

// Loosely typed populated-relation view — mirrors the current code's own
// inline `as any` casts after `.populate()`, since Mongoose's static types
// don't reflect populate() results anyway.
export interface OrderWithRelations extends Omit<
  OrderRecord,
  'consumer' | 'deliveryAgent' | 'sourceWarehouse'
> {
  consumer: { _id: string; name: string; phone?: string; address?: string; location?: unknown } | string;
  deliveryAgent: { _id: string; name: string; phone?: string; currentLocation?: unknown } | string | null;
  sourceWarehouse: { _id: string; name: string; address?: string } | string;
}

export interface PaymentsFilter {
  customerId?: string;
  method?: string;
  from?: string;
  to?: string;
  verified?: 'verified' | 'unverified' | 'all';
  page?: number;
  limit?: number;
}

export interface RatingSummary {
  /** Null without ratings. */
  average: number | null;
  count: number;
  latest: { order: string; customerName: string; stars: number; note: string | null; ratedAt: Date }[];
}

export interface OrderRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateOrderData): Promise<OrderRecord>;
  /** `consumer`/`deliveryAgent` populated (name/phone[/address/location]). */
  list(
    filter: Record<string, unknown>,
    opts: ListOptions,
  ): Promise<{ data: OrderWithRelations[]; total: number }>;
  findById(id: string, ctx?: TransactionContext): Promise<OrderRecord | null>;
  /** `consumer`, `deliveryAgent`, `sourceWarehouse` populated — for the order-detail page. */
  findByIdWithFullRelations(id: string): Promise<OrderWithRelations | null>;
  /** Is this agent already mid-delivery on some other order? (in-transit/partial-delivery, excluding `excludeOrderId` and orders whose remainder isn't needed) */
  existsActiveForAgent(agencyId: string, agentId: string, excludeOrderId: string): Promise<boolean>;
  /** The orders `listLoadedQuantities` is about, with their godown. */
  listLoadedOrders(
    agencyId: string,
    agentId: string,
    ctx?: TransactionContext,
    exceptOrderId?: string,
  ): Promise<Pick<OrderRecord, '_id' | 'quantity' | 'sourceWarehouse'>[]>;
  /** Remaining `quantity` of every order loaded on this agent's truck, skipping orders whose remainder isn't needed. */
  listLoadedQuantities(
    agencyId: string,
    agentId: string,
    ctx?: TransactionContext,
    exceptOrderId?: string,
  ): Promise<Record<string, number>[]>;
  /** Partial field update — caller (OrdersService) computes the new field values and every business-rule check itself. */
  update(id: string, patch: Partial<OrderRecord>, ctx?: TransactionContext): Promise<OrderRecord | null>;
  /** Gives a pending order to an agent in one step. Null when it is no longer pending, so two agents can't both get it. */
  /** Null when it was loaded, closed or cancelled meanwhile. */
  cancelIfNotLoaded(id: string, agencyId: string, consumerId: string): Promise<OrderRecord | null>;

  assignIfPending(
    id: string,
    agencyId: string,
    agentId: string,
    promisedDeliveryBy: Date | null,
  ): Promise<OrderRecord | null>;
  /** Ratings of this agent's deliveries, with the newest few. */
  summarizeRatings(
    agencyId: string,
    agentId: string,
    ratedAt?: { $gte?: Date; $lte?: Date },
  ): Promise<RatingSummary>;
  listPaymentsAggregate(
    agencyId: string,
    filters: PaymentsFilter,
  ): Promise<{ data: Record<string, unknown>[]; total: number }>;
  /** Atomic push, so it can't undo a handover mark made on an earlier payment at the same moment. */
  addPayment(id: string, payment: PaymentHistoryEntry, ctx?: TransactionContext): Promise<void>;
  /** Cash taken by each agent and not yet counted by an admin. */
  listUncountedCash(
    agencyId: string,
    agentId?: string,
    ctx?: TransactionContext,
  ): Promise<{ agentId: string; amount: number }[]>;
  /** Marks all of an agent's uncounted cash as counted in this handover. */
  markCashCounted(
    agencyId: string,
    agentId: string,
    handoverId: string,
    ctx?: TransactionContext,
  ): Promise<void>;
  /** What each agent took in [from, to), by payment method. */
  sumCollectedByMethod(
    agencyId: string,
    from: Date,
    to: Date,
  ): Promise<{ agentId: string | null; method: PaymentMethod; amount: number }[]>;
  /** Orders no agent has yet, `consumer` populated — for the agents' "what's nearby" list. */
  findUnassigned(agencyId: string, first: 'oldest' | 'newest', limit: number): Promise<OrderWithRelations[]>;
  /**
   * Every order still "on the plate" (assigned/pickedup/in-transit/partial-
   * delivery) for any of the given agents, `consumer` populated — one query
   * for either the admin assignment-suggestions panel (all candidate
   * agents at once, grouped by agent in the service layer) or a single
   * agent's own nearest-drop view (`agentIds: [me]`). See Delivery Pro.
   */
  listActiveForAgents(agencyId: string, agentIds: string[]): Promise<OrderWithRelations[]>;
  /**
   * Count of orders this agent fully delivered (delivered/completed) whose
   * last status change falls in [from, to) — Managing Pro's target
   * achievement tracking. `updatedAt` is an approximation of "when
   * delivered" (no separate delivered-at timestamp on Order itself); the
   * OrderEvent log has exact per-transition times but joining it here would
   * be needless complexity for a target-tracking feature.
   */
  countDeliveredForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number>;
  /** Orders this customer is still part of: anything not completed or cancelled. */
  countOpenForCustomer(agencyId: string, customerId: string): Promise<number>;
  /** Ids of customers with an order still to be delivered. */
  listCustomersWaiting(agencyId: string): Promise<string[]>;
  /** Orders this agent still has to deliver. */
  countActiveForAgent(agencyId: string, agentId: string): Promise<number>;
  /** Every order placed since `from`, cancelled ones too. Same count as the usage shown on My Plan. */
  countPlacedSince(agencyId: string, from: Date): Promise<number>;
  /** Sum of amountCollected across this agent's delivered/completed orders whose last status change falls in [from, to) — same "updatedAt approximates delivered-at" caveat as countDeliveredForAgent. Managing Pro's `collectionAmount` target metric. */
  sumCollectedForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number>;
  /** Sum of originQuantity across this agent's delivered/completed orders in [from, to) — Managing Pro's `cylindersDelivered` target metric. */
  sumCylindersDeliveredForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number>;
}

export const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY');
