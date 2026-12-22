// Pure reporting — same exception as analytics/repositories/analytics.repository.ts
// ("no business rules to separate out here"). Adds the per-customer/
// per-agent/date-ranged aggregations AnalyticsRepository doesn't have
// (it's agency-wide only); all shaping/derived-metric math (frequency,
// averages, insight thresholds) stays in the service layer.

export interface OrderStatusBreakdown {
  _id: string; // OrderStatus
  count: number;
}

export interface CustomerOrderStats {
  statusBreakdown: OrderStatusBreakdown[];
  totalOrders: number;
  totalCylinders: number;
  totalBilled: number;
  totalCollected: number;
  orderDates: Date[]; // ascending — for frequency/gap calculations
}

export interface AgentOrderStats {
  statusBreakdown: OrderStatusBreakdown[];
  ordersAssigned: number;
  cylindersDelivered: number;
  totalCollected: number;
}

export interface TrendPoint {
  _id: string; // yyyy-mm-dd
  orders: number;
  amount: number;
}

export interface CylinderDemandPoint {
  _id: string; // cylinder type
  quantity: number;
}

export interface CustomerActivitySummary {
  _id: string; // customerId
  firstOrderAt: Date;
  lastOrderAt: Date;
  orderCount: number;
}

export interface AgentDeliveryPerformanceRow {
  agentId: string;
  name: string;
  ordersAssigned: number;
  delivered: number;
  cancelled: number;
  delayedCount: number;
  reassignedCount: number;
}

export interface InventoryAdjustmentAnalytics {
  totalAdjustments: number;
  netDeltaByType: Record<string, number>;
  // Targets (agent or customer) adjusted 3+ times in the period — worth a
  // look, not necessarily a problem (could be legitimate frequent
  // corrections at one location, or could be shrinkage/miscounting).
  frequentTargets: { targetId: string; targetType: 'agent' | 'customer'; adjustmentCount: number }[];
}

export interface IntelligenceRepository {
  getCustomerOrderStats(
    agencyId: string,
    customerId: string,
    from: Date,
    to: Date,
  ): Promise<CustomerOrderStats>;
  getCustomerTrend(agencyId: string, customerId: string, from: Date, to: Date): Promise<TrendPoint[]>;
  getCustomerCylinderDemand(
    agencyId: string,
    customerId: string,
    from: Date,
    to: Date,
  ): Promise<CylinderDemandPoint[]>;
  /** All-time order dates for this customer, ascending — for a "typical ordering gap" baseline independent of the report window. */
  getCustomerAllTimeOrderDates(agencyId: string, customerId: string): Promise<Date[]>;

  getAgentOrderStats(agencyId: string, agentId: string, from: Date, to: Date): Promise<AgentOrderStats>;
  getAgentTrend(agencyId: string, agentId: string, from: Date, to: Date): Promise<TrendPoint[]>;

  /** Orders placed in [from, to), grouped by current status — a date-ranged version of AnalyticsRepository's all-time-current-state breakdown. */
  getOrderStatusBreakdownInRange(agencyId: string, from: Date, to: Date): Promise<OrderStatusBreakdown[]>;

  /** First and last order date per active (>=1 order all-time) customer — used to flag customers who've gone quiet. */
  getCustomerActivity(agencyId: string): Promise<CustomerActivitySummary[]>;

  /**
   * Net udhar movement in [from, to] — positive means more credit was given
   * than collected (debt grew), negative means net collections exceeded new
   * credit (debt shrank). Deliberately period-scoped rather than trying to
   * reconstruct a point-in-time balance from `balanceAfter` snapshots — the
   * simpler, always-correct number for a "how did Udhar move this period"
   * comparison. Pass `customerId` to scope to one customer.
   */
  getLedgerNetChange(agencyId: string, from: Date, to: Date, customerId?: string): Promise<number>;

  /**
   * Per-agent delivery performance in [from, to) — the agency-wide sibling
   * of DeliverySlaRepository.getAgentPerformance (that one is single-agent,
   * on-demand; this is all-agents-at-once, for business-report-level
   * aggregate insights and anomaly detection). Deliberately its own query
   * here rather than a cross-module call to DeliverySlaRepository — same
   * "pure reporting repository, independent Mongoose access" pattern this
   * repository already follows for Order/LedgerEntry.
   */
  getAgencyDeliveryPerformanceByAgent(
    agencyId: string,
    from: Date,
    to: Date,
  ): Promise<AgentDeliveryPerformanceRow[]>;

  /** Manual inventory adjustments (Delivery Pro, see inventory-adjustments module) in [from, to). */
  getInventoryAdjustmentAnalytics(
    agencyId: string,
    from: Date,
    to: Date,
  ): Promise<InventoryAdjustmentAnalytics>;
}

export const INTELLIGENCE_REPOSITORY = Symbol('INTELLIGENCE_REPOSITORY');
