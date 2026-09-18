import { MetricComparison } from './comparison.util';
import { GeneratedInsight } from './insight-rules';
import { StockOutRisk } from './stock-prediction';

export interface ReportPeriod {
  from: Date;
  to: Date;
}

export interface TrendPointDto {
  date: string;
  orders: number;
  amount: number;
}

export interface BusinessReport {
  type: 'business';
  period: ReportPeriod;
  previousPeriod: ReportPeriod | null;
  sales: {
    orders: MetricComparison;
    revenue: MetricComparison;
    cylindersOrdered: MetricComparison;
  };
  customers: {
    newCustomers: MetricComparison;
    activeCustomers: number;
    inactiveCustomers: { customerId: string; name: string; daysSinceLastOrder: number }[];
    topCustomers: {
      customerId: string;
      name: string;
      phone?: string;
      orderCount: number;
      totalSpent: number;
    }[];
  };
  payments: {
    collections: number;
    outstandingUdharNow: number;
    netUdharChange: MetricComparison;
    paymentVsUdhar: Record<string, number>;
  };
  delivery: {
    statusBreakdown: Record<string, number>;
    agentPerformance: { agentId: string; name: string; deliveredCount: number; totalCollected: number }[];
  };
  inventory: {
    cylindersInStock: number;
    lowStock: { cylinderType: string; filledStock: number; threshold: number }[];
    cylinderDemand: { cylinderType: string; quantity: number }[];
    stockOutRisk: StockOutRisk[];
  };
  management: {
    agents: {
      agentId: string;
      name: string;
      daysPresent: number;
      attendanceRate: number;
      totalWorkingMinutes: number;
      targets: { metricKey: string; targetValue: number; actualValue: number; achievementPercent: number }[];
    }[];
  } | null;
  insights: GeneratedInsight[];
}

export interface CustomerReport {
  type: 'customer';
  entity: { customerId: string; name: string; phone?: string; status: string };
  period: ReportPeriod;
  previousPeriod: ReportPeriod | null;
  orders: {
    total: MetricComparison;
    cylinders: MetricComparison;
    avgCylindersPerOrder: MetricComparison;
    statusBreakdown: Record<string, number>;
    previousStatusBreakdown: Record<string, number>;
  };
  financial: {
    totalBilled: number;
    totalCollected: number;
    outstandingUdhar: number;
    udharLimit: number | null;
    netUdharChange: MetricComparison;
  };
  delivery: { completed: number; partial: number; cancelled: number };
  trend: TrendPointDto[];
  cylinderDemand: { cylinderType: string; quantity: number }[];
  insights: GeneratedInsight[];
}

export interface AgentReport {
  type: 'agent';
  entity: { agentId: string; name: string; phone?: string };
  period: ReportPeriod;
  previousPeriod: ReportPeriod | null;
  delivery: {
    ordersAssigned: MetricComparison;
    cylindersDelivered: MetricComparison;
    completed: number;
    partial: number;
    cancelled: number;
    completionRate: MetricComparison;
    statusBreakdown: Record<string, number>;
    totalCollected: number;
  };
  attendance: {
    daysPresent: number;
    periodDays: number;
    attendanceRate: number;
    totalWorkingMinutes: number;
  } | null;
  targets: {
    metricKey: string;
    period: string;
    targetValue: number;
    actualValue: number;
    achievementPercent: number;
  }[];
  trend: TrendPointDto[];
  insights: GeneratedInsight[];
}
