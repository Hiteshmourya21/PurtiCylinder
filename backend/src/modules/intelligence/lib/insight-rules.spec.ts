import { compareMetric } from './comparison.util';
import { agentAnomalyRules, agentInsightRules, deliveryInsightRules, inventoryAdjustmentInsightRules } from './insight-rules';

describe('deliveryInsightRules', () => {
  it('returns nothing when no orders were assigned', () => {
    expect(deliveryInsightRules({ ordersAssigned: 0, delayedCount: 0, reassignedCount: 0 })).toEqual([]);
  });

  it('returns nothing when delay/reassignment rates are below threshold', () => {
    const insights = deliveryInsightRules({ ordersAssigned: 100, delayedCount: 5, reassignedCount: 5 });
    expect(insights).toEqual([]);
  });

  it('flags a warning delay rate at 15-29%', () => {
    const [insight] = deliveryInsightRules({ ordersAssigned: 100, delayedCount: 20, reassignedCount: 0 });
    expect(insight).toMatchObject({ type: 'business_delivery_delays', severity: 'warning' });
  });

  it('flags a critical delay rate at 30%+', () => {
    const [insight] = deliveryInsightRules({ ordersAssigned: 100, delayedCount: 35, reassignedCount: 0 });
    expect(insight).toMatchObject({ type: 'business_delivery_delays', severity: 'critical' });
  });

  it('flags a high reassignment rate', () => {
    const insights = deliveryInsightRules({ ordersAssigned: 100, delayedCount: 0, reassignedCount: 20 });
    expect(insights).toContainEqual(expect.objectContaining({ type: 'business_reassignment_rate' }));
  });
});

describe('agentAnomalyRules', () => {
  function agent(overrides: Partial<Parameters<typeof agentAnomalyRules>[0]['agents'][number]>) {
    return {
      agentId: 'a1',
      name: 'Agent',
      ordersAssigned: 10,
      cancellationRate: 5,
      delayedRate: 5,
      reassignedCount: 0,
      ...overrides,
    };
  }

  it('returns nothing with fewer than 3 qualifying agents', () => {
    const agents = [agent({ agentId: 'a1' }), agent({ agentId: 'a2', cancellationRate: 50 })];
    expect(agentAnomalyRules({ agents })).toEqual([]);
  });

  it('ignores low-volume agents when checking the minimum qualifying count', () => {
    const agents = [
      agent({ agentId: 'a1' }),
      agent({ agentId: 'a2' }),
      agent({ agentId: 'a3', ordersAssigned: 2, cancellationRate: 80 }), // below MIN_ORDERS
    ];
    expect(agentAnomalyRules({ agents })).toEqual([]);
  });

  it('flags an agent whose cancellation rate is a clear outlier vs. the agency average', () => {
    const agents = [
      agent({ agentId: 'a1', cancellationRate: 5 }),
      agent({ agentId: 'a2', cancellationRate: 5 }),
      agent({ agentId: 'a3', name: 'Outlier Agent', cancellationRate: 40 }),
    ];
    const insights = agentAnomalyRules({ agents });
    expect(insights).toContainEqual(
      expect.objectContaining({
        type: 'agent_anomaly_cancellation',
        relatedEntityType: 'delivery_agent',
        relatedEntityId: 'a3',
      }),
    );
  });

  it('flags an agent whose delayed-delivery rate is a clear outlier', () => {
    const agents = [
      agent({ agentId: 'a1', delayedRate: 5 }),
      agent({ agentId: 'a2', delayedRate: 5 }),
      agent({ agentId: 'a3', name: 'Outlier Agent', delayedRate: 40 }),
    ];
    const insights = agentAnomalyRules({ agents });
    expect(insights).toContainEqual(expect.objectContaining({ type: 'agent_anomaly_delay', relatedEntityId: 'a3' }));
  });

  it('does not flag agents within normal range of each other', () => {
    const agents = [
      agent({ agentId: 'a1', cancellationRate: 8, delayedRate: 8 }),
      agent({ agentId: 'a2', cancellationRate: 10, delayedRate: 10 }),
      agent({ agentId: 'a3', cancellationRate: 9, delayedRate: 9 }),
    ];
    expect(agentAnomalyRules({ agents })).toEqual([]);
  });
});

describe('inventoryAdjustmentInsightRules', () => {
  it('maps each frequent target to a warning insight linking to it', () => {
    const insights = inventoryAdjustmentInsightRules({
      frequentTargets: [{ targetId: 'u1', targetType: 'agent', adjustmentCount: 4, name: 'Agent One' }],
    });
    expect(insights).toEqual([
      expect.objectContaining({
        type: 'inventory_frequent_adjustment',
        severity: 'warning',
        relatedEntityType: 'delivery_agent',
        relatedEntityId: 'u1',
      }),
    ]);
  });

  it('maps a customer target to the customer entity type', () => {
    const [insight] = inventoryAdjustmentInsightRules({
      frequentTargets: [{ targetId: 'u2', targetType: 'customer', adjustmentCount: 3, name: 'Customer One' }],
    });
    expect(insight.relatedEntityType).toBe('customer');
  });

  it('returns an empty array with no frequent targets', () => {
    expect(inventoryAdjustmentInsightRules({ frequentTargets: [] })).toEqual([]);
  });
});

describe('agentInsightRules — attendance/completion cross-analysis', () => {
  it('fires a combined insight only when both attendance and completion rate meaningfully declined', () => {
    const insights = agentInsightRules({
      targets: [],
      completionRateComparison: compareMetric(50, 80), // -37.5%
      attendanceRateComparison: compareMetric(60, 90), // -33%
    });
    expect(insights).toContainEqual(
      expect.objectContaining({ type: 'agent_attendance_completion_both_declined' }),
    );
  });

  it('does not fire the combined insight when only one metric declined', () => {
    const insights = agentInsightRules({
      targets: [],
      completionRateComparison: compareMetric(50, 80), // declined
      attendanceRateComparison: compareMetric(90, 80), // improved
    });
    expect(insights).not.toContainEqual(
      expect.objectContaining({ type: 'agent_attendance_completion_both_declined' }),
    );
  });

  it('does not fire the combined insight when attendance data is unavailable', () => {
    const insights = agentInsightRules({
      targets: [],
      completionRateComparison: compareMetric(50, 80),
      attendanceRateComparison: null,
    });
    expect(insights).not.toContainEqual(
      expect.objectContaining({ type: 'agent_attendance_completion_both_declined' }),
    );
  });
});
