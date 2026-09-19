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
    // Delivery Pro only — null when the add-on isn't on the agency's plan.
    performance: {
      ordersAssigned: number;
      delayedCount: number;
      reassignedCount: number;
      delayedRate: number;
      reassignmentRate: number;
    } | null;
  };
  inventory: {
    cylindersInStock: number;
    lowStock: { cylinderType: string; filledStock: number; threshold: number }[];
    cylinderDemand: { cylinderType: string; quantity: number }[];
    stockOutRisk: StockOutRisk[];
    // Delivery Pro only (manual inventory adjustments are gated there) — null otherwise.
    adjustments: {
      totalAdjustments: number;
      netDeltaByType: Record<string, number>;
      frequentTargets: {
        targetId: string;
        targetType: 'agent' | 'customer';
        name: string;
        adjustmentCount: number;
      }[];
    } | null;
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
  // Purely descriptive (no ML/clustering) — see IntelligenceReportService.
  // buildOrderingPattern. Null fields mean not enough order history yet.
  orderingPattern: {
    preferredCylinderType: string | null;
    avgIntervalDays: number | null;
    mostCommonWeekday: string | null;
  };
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
