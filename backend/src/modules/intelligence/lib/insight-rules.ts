// The insight engine — deterministic, threshold-based, no ML/LLM (per the
// explicit MVP boundary). `Metric + Current + Previous + Business Rules =
// Insight`. Every rule here only fires when the underlying comparison
// actually supports it (insufficient data / unchanged / below-threshold
// moves never generate noise) — see compareMetric in comparison.util.ts.

import { InsightSeverity } from '../schemas/insight-action.schema';
import { MetricComparison } from './comparison.util';

export interface GeneratedInsight {
  type: string;
  severity: InsightSeverity;
  message: string;
  recommendedAction?: string | null;
  // Set by the calling service (the pure rule functions below don't know
  // ids) — lets the frontend link an insight straight to the customer/
  // agent/order it's about, in both the report preview and the Action
  // Center. Omitted for agency-wide insights (business growth/decline,
  // stock-out risk).
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
}

// Below this magnitude a % move reads as noise, not a real signal —
// mirrors the product brief's explicit "avoid noisy insights" instruction.
const MEANINGFUL_CHANGE_PCT = 10;

function growthInsight(params: {
  type: string;
  label: string;
  comparison: MetricComparison;
  /** true: an increase is good news (orders, revenue). false: an increase is bad news (outstanding udhar, cancellations). */
  positiveIsGood: boolean;
  recommendedAction?: { onBad?: string; onGood?: string };
}): GeneratedInsight | null {
  const { comparison, positiveIsGood } = params;
  if (comparison.direction === 'insufficient_data' || comparison.direction === 'unchanged') return null;
  if (comparison.changePct == null) return null; // "new" from a zero baseline — no meaningful % to report
  if (Math.abs(comparison.changePct) < MEANINGFUL_CHANGE_PCT) return null;

  const isIncrease = comparison.direction === 'increase';
  const isGoodNews = isIncrease === positiveIsGood;
  const pct = Math.abs(comparison.changePct).toFixed(0);
  const verb = isIncrease ? 'increased' : 'decreased';

  return {
    type: params.type,
    severity: isGoodNews ? 'info' : 'warning',
    message: `${params.label} ${verb} by ${pct}% compared with the previous period.`,
    recommendedAction: isGoodNews
      ? (params.recommendedAction?.onGood ?? null)
      : (params.recommendedAction?.onBad ?? null),
  };
}

export function customerInsightRules(input: {
  ordersComparison: MetricComparison;
  avgOrderSizeComparison: MetricComparison;
  udharComparison: MetricComparison;
  daysSinceLastOrder: number | null;
  typicalGapDays: number | null;
}): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];

  const ordering = growthInsight({
    type: 'customer_order_frequency',
    label: 'Ordering frequency',
    comparison: input.ordersComparison,
    positiveIsGood: true,
  });
  if (ordering) insights.push(ordering);

  const avgSize = growthInsight({
    type: 'customer_avg_order_size',
    label: "The customer's average order size",
    comparison: input.avgOrderSizeComparison,
    positiveIsGood: true,
  });
  if (avgSize) insights.push(avgSize);

  const udhar = growthInsight({
    type: 'customer_udhar_change',
    label: 'Outstanding Udhar',
    comparison: input.udharComparison,
    positiveIsGood: false,
    recommendedAction: { onBad: "Review the customer's credit limit or follow up on payment." },
  });
  if (udhar) insights.push(udhar);

  if (input.daysSinceLastOrder != null && input.typicalGapDays != null && input.typicalGapDays > 0) {
    if (input.daysSinceLastOrder > input.typicalGapDays * 1.5) {
      insights.push({
        type: 'customer_inactive',
        severity: 'warning',
        message: `The customer has not ordered for ${input.daysSinceLastOrder} days — longer than their typical ~${Math.round(input.typicalGapDays)}-day ordering interval.`,
        recommendedAction: 'Consider a reminder or checking in with the customer.',
      });
    }
  }

  return insights;
}

export function agentInsightRules(input: {
  targets: { metricKey: string; targetValue: number; actualValue: number; achievementPercent: number }[];
  completionRateComparison: MetricComparison;
  attendanceRateComparison: MetricComparison | null;
}): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];

  for (const target of input.targets) {
    if (target.achievementPercent >= 100) {
      insights.push({
        type: 'agent_target_achieved',
        severity: 'info',
        message: `Target achievement was ${target.achievementPercent}% for ${target.metricKey} during this period.`,
      });
    } else if (target.achievementPercent < 70) {
      insights.push({
        type: 'agent_target_below_expectation',
        severity: 'warning',
        message: `Target achievement was only ${target.achievementPercent}% for ${target.metricKey}, below expectation.`,
        recommendedAction: 'Review workload/assignment for this agent.',
      });
    }
  }

  const completion = growthInsight({
    type: 'agent_completion_rate',
    label: 'Delivery completion rate',
    comparison: input.completionRateComparison,
    positiveIsGood: true,
  });
  if (completion) insights.push(completion);

  if (input.attendanceRateComparison) {
    const attendance = growthInsight({
      type: 'agent_attendance_rate',
      label: 'Attendance rate',
      comparison: input.attendanceRateComparison,
      positiveIsGood: true,
    });
    if (attendance) insights.push(attendance);
  }

  return insights;
}

export function businessInsightRules(input: {
  ordersComparison: MetricComparison;
  revenueComparison: MetricComparison;
  udharOutstandingComparison: MetricComparison;
  inactiveCustomerCount: number;
  lowStockTypeCount: number;
}): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];

  const orders = growthInsight({
    type: 'business_orders',
    label: 'Orders',
    comparison: input.ordersComparison,
    positiveIsGood: true,
  });
  if (orders) insights.push(orders);

  const revenue = growthInsight({
    type: 'business_revenue',
    label: 'Collections',
    comparison: input.revenueComparison,
    positiveIsGood: true,
  });
  if (revenue) insights.push(revenue);

  const udhar = growthInsight({
    type: 'business_udhar',
    label: 'Outstanding Udhar',
    comparison: input.udharOutstandingComparison,
    positiveIsGood: false,
    recommendedAction: { onBad: 'Review customers with the largest outstanding balances.' },
  });
  if (udhar) insights.push(udhar);

  if (input.inactiveCustomerCount > 0) {
    insights.push({
      type: 'business_inactive_customers',
      severity: input.inactiveCustomerCount >= 5 ? 'warning' : 'info',
      message: `${input.inactiveCustomerCount} customer(s) have gone quiet — no order in longer than their usual ordering gap.`,
      recommendedAction: 'Review the inactive customer list and consider reaching out.',
    });
  }

  if (input.lowStockTypeCount > 0) {
    insights.push({
      type: 'business_low_stock',
      severity: 'critical',
      message: `${input.lowStockTypeCount} cylinder type(s) are below the low-stock threshold.`,
      recommendedAction: 'Plan a factory-in / restock.',
    });
  }

  return insights;
}
