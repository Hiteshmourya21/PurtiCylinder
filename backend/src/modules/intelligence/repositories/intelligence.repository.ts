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
  lastOrderAt: Date;
  orderCount: number;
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

  /** Last order date per active (>=1 order all-time) customer — used to flag customers who've gone quiet. */
  getCustomerLastOrderDates(agencyId: string): Promise<CustomerActivitySummary[]>;

  /**
   * Net udhar movement in [from, to] — positive means more credit was given
   * than collected (debt grew), negative means net collections exceeded new
   * credit (debt shrank). Deliberately period-scoped rather than trying to
   * reconstruct a point-in-time balance from `balanceAfter` snapshots — the
   * simpler, always-correct number for a "how did Udhar move this period"
   * comparison. Pass `customerId` to scope to one customer.
   */
  getLedgerNetChange(agencyId: string, from: Date, to: Date, customerId?: string): Promise<number>;
}

export const INTELLIGENCE_REPOSITORY = Symbol('INTELLIGENCE_REPOSITORY');
