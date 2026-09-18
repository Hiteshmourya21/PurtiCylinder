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

export interface DelayedOrderRow {
  _id: string;
  consumer: string;
  deliveryAgent: string | null;
  priority: 'normal' | 'high' | 'urgent';
  promisedDeliveryBy: Date;
}

export interface DeliverySlaRepository {
  getOpsSummary(agencyId: string): Promise<OpsSummary>;
  getAgentWorkload(agencyId: string): Promise<AgentWorkloadRow[]>;
  /** Orders past their SLA deadline, still in flight, not yet flagged — the cron's own worklist. */
  findDelayedUnflagged(agencyId: string, now: Date): Promise<DelayedOrderRow[]>;
  markDelayFlagged(orderId: string, flaggedAt: Date): Promise<void>;
}

export const DELIVERY_SLA_REPOSITORY = Symbol('DELIVERY_SLA_REPOSITORY');
