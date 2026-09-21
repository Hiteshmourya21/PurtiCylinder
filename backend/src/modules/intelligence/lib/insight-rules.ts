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

    // Cross-analysis (deliberately correlational, not causal language —
    // "both declined" never "attendance caused the drop") between two
    // signals already computed above, for the same agent/period, no extra
    // query. Only fires when both independently clear their own
    // meaningful-change threshold (the `growthInsight` calls above) AND
    // both specifically moved down, not just "changed."
    if (
      attendance &&
      completion &&
      input.attendanceRateComparison.direction === 'decrease' &&
      input.completionRateComparison.direction === 'decrease'
    ) {
      insights.push({
        type: 'agent_attendance_completion_both_declined',
        severity: 'warning',
        message:
          'Both attendance rate and delivery completion rate declined this period — may be worth a check-in.',
        recommendedAction: 'Review workload and attendance together before drawing conclusions.',
      });
    }
  }

  return insights;
}

export function agentAnomalyRules(input: {
  agents: {
    agentId: string;
    name: string;
    ordersAssigned: number;
    cancellationRate: number;
    delayedRate: number;
    reassignedCount: number;
  }[];
}): GeneratedInsight[] {
  // Bounded to agents with enough volume that a rate is meaningful, and
  // only compared against the agency's own average — never an absolute
  // threshold, since a "normal" rate varies agency to agency. Needs at
  // least 3 qualifying agents; an "average" of 1-2 agents isn't a baseline.
  const MIN_ORDERS = 5;
  const OUTLIER_MULTIPLIER = 1.5;
  const qualifying = input.agents.filter((a) => a.ordersAssigned >= MIN_ORDERS);
  if (qualifying.length < 3) return [];

  const avg = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const avgCancellationRate = avg(qualifying.map((a) => a.cancellationRate));
  const avgDelayedRate = avg(qualifying.map((a) => a.delayedRate));

  const insights: GeneratedInsight[] = [];
  for (const agent of qualifying) {
    if (avgCancellationRate > 0 && agent.cancellationRate > avgCancellationRate * OUTLIER_MULTIPLIER) {
      insights.push({
        type: 'agent_anomaly_cancellation',
        severity: 'warning',
        message: `${agent.name}'s cancellation rate (${agent.cancellationRate.toFixed(0)}%) is notably higher than the agency average (${avgCancellationRate.toFixed(0)}%) this period.`,
        recommendedAction: 'Worth a look — could be assignment quality, area, or something else entirely.',
        relatedEntityType: 'delivery_agent',
        relatedEntityId: agent.agentId,
      });
    }
    if (avgDelayedRate > 0 && agent.delayedRate > avgDelayedRate * OUTLIER_MULTIPLIER) {
      insights.push({
        type: 'agent_anomaly_delay',
        severity: 'warning',
        message: `${agent.name}'s delayed-delivery rate (${agent.delayedRate.toFixed(0)}%) is notably higher than the agency average (${avgDelayedRate.toFixed(0)}%) this period.`,
        recommendedAction: "Review this agent's workload/route before assuming a performance issue.",
        relatedEntityType: 'delivery_agent',
        relatedEntityId: agent.agentId,
      });
    }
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

// Agency-wide delivery signals — Delivery Pro only (see IntelligenceReportService).
export function deliveryInsightRules(input: {
  ordersAssigned: number;
  delayedCount: number;
  reassignedCount: number;
}): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];
  if (input.ordersAssigned === 0) return insights;

  const delayedRate = (input.delayedCount / input.ordersAssigned) * 100;
  if (delayedRate >= 15) {
    insights.push({
      type: 'business_delivery_delays',
      severity: delayedRate >= 30 ? 'critical' : 'warning',
      message: `${delayedRate.toFixed(0)}% of assigned deliveries were delayed past their promised time this period.`,
      recommendedAction: 'Check the Delivery Exception Center for the specific orders/agents involved.',
    });
  }

  const reassignmentRate = (input.reassignedCount / input.ordersAssigned) * 100;
  if (reassignmentRate >= 15) {
    insights.push({
      type: 'business_reassignment_rate',
      severity: 'warning',
      message: `${reassignmentRate.toFixed(0)}% of assigned deliveries were reassigned to a different agent this period.`,
      recommendedAction:
        'Frequent reassignment can mean an assignment-quality or agent-availability issue worth reviewing.',
    });
  }

  return insights;
}

// Delivery Pro's manual inventory-adjustment audit trail (Phase B, see
// inventory-adjustments module) — flags targets adjusted often enough that
// it's worth a look, not necessarily a problem.
export function inventoryAdjustmentInsightRules(input: {
  frequentTargets: {
    targetId: string;
    targetType: 'agent' | 'customer';
    adjustmentCount: number;
    name: string;
  }[];
}): GeneratedInsight[] {
  return input.frequentTargets.map((target) => ({
    type: 'inventory_frequent_adjustment',
    severity: 'warning' as const,
    message: `${target.name}'s inventory was manually adjusted ${target.adjustmentCount} times this period.`,
    recommendedAction:
      'Worth a look — could be legitimate ongoing corrections, or worth investigating the discrepancy.',
    relatedEntityType: target.targetType === 'agent' ? 'delivery_agent' : 'customer',
    relatedEntityId: target.targetId,
  }));
}
