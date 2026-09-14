// Pure reporting — no business rules to separate out here, unlike every
// other module's repository. This just moves the raw aggregation queries out
// of AnalyticsService verbatim; all the shaping (the .map()s, kpis object
// construction, percentage-change math) stays in the service.

export interface DashboardRawData {
  ordersByStatusAll: { _id: string; count: number }[];
  revenueAgg: { totalCollected: number; totalOrdered: number }[];
  consumerCount: number;
  agentCount: number;
  ordersOverTime: { _id: string; orders: number; revenue: number }[];
  cylinderDemand: { _id: string; quantity: number }[];
  paymentVsUdhar: { _id: string; amount: number }[];
  topCustomers: { _id: string; name: string; phone: string; orderCount: number; totalSpent: number }[];
  agentPerformance: { _id: string; agentName: string; deliveredCount: number; totalCollected: number }[];
  activeDeliveries: number;
}

export interface PeriodSummary {
  orders: number;
  revenue: number;
  newCustomers: number;
  cylindersOrdered: number;
}

export interface UsageRawData {
  deliveryAgents: number;
  consumers: number;
  ordersThisMonth: number;
}

export interface AnalyticsRepository {
  getDashboardRawData(agencyId: string, from: Date, to: Date): Promise<DashboardRawData>;
  getPeriodSummary(agencyId: string, from: Date, to: Date): Promise<PeriodSummary>;
  getUsageRawData(agencyId: string, startOfMonth: Date): Promise<UsageRawData>;
}

export const ANALYTICS_REPOSITORY = Symbol('ANALYTICS_REPOSITORY');
