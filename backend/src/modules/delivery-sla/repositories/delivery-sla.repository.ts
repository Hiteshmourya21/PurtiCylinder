// Pure reporting — same exception as analytics/intelligence repositories
// ("no business rules to separate out here"). Delivery Pro's ops-dashboard
// aggregates plus the delay-detection cron's own query, kept out of
// OrderRepository since neither belongs to Orders' own CRUD surface.

export interface OpsSummary {
  pendingCount: number;
  assignedCount: number;
  activeCount: number; // pickedup / in-transit / partial-delivery
  delayedCount: number; // past promisedDeliveryBy, not yet delivered
}

export interface AgentWorkloadRow {
  agentId: string;
  name: string;
  activeOrderCount: number;
}

export type OrderPriority = 'normal' | 'high' | 'urgent' | null;

export interface DelayedOrderRow {
  _id: string;
  consumer: string;
  deliveryAgent: string | null;
  priority: OrderPriority;
  promisedDeliveryBy: Date;
}

export interface ExceptionOrderRow {
  _id: string;
  consumerName: string;
  deliveryAgentName: string | null;
  status: string;
  priority: OrderPriority;
  promisedDeliveryBy: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentPerformanceMetrics {
  ordersAssigned: number;
  delivered: number;
  partial: number;
  cancelled: number;
  successfulDeliveryRate: number; // delivered / ordersAssigned, 0-100
  partialDeliveryRate: number;
  failedDeliveryRate: number; // cancelled / ordersAssigned
  avgCompletionMinutes: number | null; // null when there's no delivered order to average
  onTimeDeliveryRate: number | null; // null when no delivered order had a deadline to judge against
  delayedCount: number;
  reassignedCount: number; // times an order was reassigned away from OR onto this agent
}

export interface AreaPerformanceRow {
  // null = orders whose customer had no area set at placement time.
  area: string | null;
  ordersAssigned: number;
  delivered: number;
  cancelled: number;
  delayedCount: number;
  successfulDeliveryRate: number; // delivered / ordersAssigned, 0-100
  delayedRate: number; // delayedCount / ordersAssigned
  onTimeDeliveryRate: number | null; // null when no delivered order had a deadline to judge against
  avgCompletionMinutes: number | null; // null when there's no delivered order to average
}

export interface DeliverySlaRepository {
  getOpsSummary(agencyId: string): Promise<OpsSummary>;
  getAgentWorkload(agencyId: string): Promise<AgentWorkloadRow[]>;
  /** Orders past their SLA deadline, still in flight, not yet flagged — the cron's own worklist. */
  findDelayedUnflagged(agencyId: string, now: Date): Promise<DelayedOrderRow[]>;
  markDelayFlagged(orderId: string, flaggedAt: Date): Promise<void>;

  /** Unassigned orders — the Exception Center's "needs an agent" list. */
  findUnassignedOrders(agencyId: string, limit: number): Promise<ExceptionOrderRow[]>;
  /** Orders already flagged delayed, still in flight. */
  findDelayedOrders(agencyId: string, limit: number): Promise<ExceptionOrderRow[]>;
  /** High/urgent orders whose deadline falls within `withinMinutes` from now but hasn't passed yet. */
  findApproachingSlaOrders(
    agencyId: string,
    withinMinutes: number,
    limit: number,
  ): Promise<ExceptionOrderRow[]>;
  /** Cancelled/partial-delivery orders updated since `since` — recent delivery failures. */
  findRecentFailedOrPartial(agencyId: string, since: Date, limit: number): Promise<ExceptionOrderRow[]>;

  /** Deterministic delivery performance for one agent over [from, to) — the shared metric provider Managing Pro/Intelligence Pro can both read instead of recomputing. */
  getAgentPerformance(
    agencyId: string,
    agentId: string,
    from: Date,
    to: Date,
  ): Promise<AgentPerformanceMetrics>;

  /** Delivery performance grouped by the customer's snapshotted `Order.area`, over [from, to). */
  getAreaPerformance(agencyId: string, from: Date, to: Date): Promise<AreaPerformanceRow[]>;
}

export const DELIVERY_SLA_REPOSITORY = Symbol('DELIVERY_SLA_REPOSITORY');
