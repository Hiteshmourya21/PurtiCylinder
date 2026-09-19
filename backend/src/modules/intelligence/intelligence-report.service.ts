import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { Role } from '../../common/enums/role.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { LedgerService } from '../ledger/ledger.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { UsersService } from '../users/users.service';
import { AttendanceService } from '../attendance/attendance.service';
import { PerformanceTargetsService } from '../performance-targets/performance-targets.service';
import { INTELLIGENCE_REPOSITORY, IntelligenceRepository } from './repositories/intelligence.repository';
import { compareMetric, previousEquivalentRange, MetricComparison } from './lib/comparison.util';
import {
  customerInsightRules,
  agentInsightRules,
  agentAnomalyRules,
  businessInsightRules,
  deliveryInsightRules,
  inventoryAdjustmentInsightRules,
  GeneratedInsight,
} from './lib/insight-rules';
import { computeStockOutRisk, stockOutInsights } from './lib/stock-prediction';
import { IntelligenceActionsService } from './intelligence-actions.service';
import { AgentReport, BusinessReport, CustomerReport, ReportPeriod, TrendPointDto } from './lib/report.types';

export interface ReportRange {
  from?: string;
  to?: string;
  /** Defaults to true — pass false to skip computing/returning the previous-period comparison. */
  compare?: boolean;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function resolveRange(range: ReportRange): ReportPeriod {
  const to = range.to ? new Date(range.to) : new Date();
  const from = range.from ? new Date(range.from) : new Date(to.getTime() - 29 * MS_PER_DAY);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from, to };
}

function toTrendDto(rows: { _id: string; orders: number; amount: number }[]): TrendPointDto[] {
  return rows.map((r) => ({ date: r._id, orders: r.orders, amount: r.amount }));
}

function periodDaysBetween(from: Date, to: Date): number {
  return Math.max(1, Math.round((to.getTime() - from.getTime()) / MS_PER_DAY));
}

function overlapsPeriod(periodStart: Date, periodEnd: Date, from: Date, to: Date): boolean {
  return new Date(periodStart).getTime() < to.getTime() && new Date(periodEnd).getTime() > from.getTime();
}

function refId(ref: { _id: string } | string): string {
  return typeof ref === 'string' ? ref : ref._id;
}

/**
 * The report generator — Intelligence Pro's core engine. Deliberately
 * composes existing services (AnalyticsService, LedgerService,
 * AttendanceService, PerformanceTargetsService, WarehousesService) rather
 * than duplicating their aggregations; only the customer/agent-scoped,
 * date-ranged queries that don't exist anywhere else live in
 * IntelligenceRepository. See premiumModules.md §7's ReportRequest →
 * providers → comparison → insights → render pipeline.
 */
@Injectable()
export class IntelligenceReportService {
  constructor(
    @Inject(INTELLIGENCE_REPOSITORY) private readonly intelligence: IntelligenceRepository,
    private readonly agenciesService: AgenciesService,
    private readonly analyticsService: AnalyticsService,
    private readonly ledgerService: LedgerService,
    private readonly warehousesService: WarehousesService,
    private readonly usersService: UsersService,
    private readonly attendanceService: AttendanceService,
    private readonly performanceTargetsService: PerformanceTargetsService,
    private readonly insightActions: IntelligenceActionsService,
  ) {}

  async assertIntelligenceProEnabled(agencyId: string): Promise<void> {
    const enabled = await this.agenciesService.hasFeature(agencyId, 'intelligencePro');
    if (!enabled) {
      throw new ConflictAppException(
        'INTELLIGENCE_PRO_NOT_ON_PLAN',
        'Intelligence Pro is not enabled for your agency. Ask your admin to add the Intelligence Pro add-on.',
      );
    }
  }

  // ---------------------------------------------------------------------
  // Business report — also powers the Intelligence Pro dashboard (same
  // data, the frontend just renders a subset for the compact dashboard
  // view vs. the full report preview). See premiumModules.md §7.
  // ---------------------------------------------------------------------
  async generateBusinessReport(agencyId: string, range: ReportRange): Promise<BusinessReport> {
    await this.assertIntelligenceProEnabled(agencyId);
    const { from, to } = resolveRange(range);
    const compare = range.compare !== false;
    const prev = compare ? previousEquivalentRange(from, to) : null;
    const fromIso = from.toISOString();
    const toIso = to.toISOString();

    const [
      dashboard,
      comparison,
      statusBreakdown,
      netUdharChange,
      lowStock,
      warehouses,
      agents,
      lastOrderDates,
      hasManagingPro,
      hasDeliveryPro,
    ] = await Promise.all([
      this.analyticsService.getDashboard(agencyId, { from: fromIso, to: toIso }),
      // Always fetched (cheap, same query either way) — `compare` only
      // controls whether the *previous* half gets surfaced below.
      this.analyticsService.getPeriodComparison(agencyId, { from: fromIso, to: toIso }),
      this.intelligence.getOrderStatusBreakdownInRange(agencyId, from, to),
      this.intelligence.getLedgerNetChange(agencyId, from, to),
      this.warehousesService.getLowStockSummary(agencyId),
      this.warehousesService.listByAgency(agencyId),
      this.usersService.listByAgency(agencyId, Role.DELIVERY_AGENT),
      this.intelligence.getCustomerLastOrderDates(agencyId),
      this.agenciesService.hasFeature(agencyId, 'managingPro'),
      this.agenciesService.hasFeature(agencyId, 'deliveryPro'),
    ]);

    const previousNetUdharChange = prev
      ? await this.intelligence.getLedgerNetChange(agencyId, prev.from, prev.to)
      : null;

    const statusMap = Object.fromEntries(statusBreakdown.map((r) => [r._id, r.count]));

    // Deterministic inactivity flag: a customer with >=2 all-time orders
    // whose gap since their last order exceeds 1.5x their own historical
    // average gap — same rule the customer report uses per-customer,
    // applied agency-wide here to build the inactive list.
    const inactiveCustomers = await this.computeInactiveCustomers(agencyId, lastOrderDates);

    const management = hasManagingPro ? await this.buildManagementSummary(agencyId, agents, from, to) : null;
    const deliveryAnalytics = hasDeliveryPro ? await this.buildDeliveryAnalytics(agencyId, from, to) : null;
    const inventoryAdjustmentAnalytics = hasDeliveryPro
      ? await this.buildInventoryAdjustmentAnalytics(agencyId, from, to)
      : null;

    const ordersComparison = compareMetric(
      comparison.current.orders,
      compare ? comparison.previous.orders : null,
    );
    const revenueComparison = compareMetric(
      comparison.current.revenue,
      compare ? comparison.previous.revenue : null,
    );
    const cylindersComparison = compareMetric(
      comparison.current.cylindersOrdered,
      compare ? comparison.previous.cylindersOrdered : null,
    );
    const newCustomersComparison = compareMetric(
      comparison.current.newCustomers,
      compare ? comparison.previous.newCustomers : null,
    );
    const udharComparison = compareMetric(netUdharChange, prev ? previousNetUdharChange : null);

    // Stock-out prediction (moving average, no ML — see stock-prediction.ts):
    // demand over the report's own period ÷ its length in days, projected
    // against current stock across every warehouse.
    const currentStockByType: Record<string, number> = {};
    for (const warehouse of warehouses) {
      for (const [type, qty] of Object.entries(
        (warehouse as { filledStock?: Record<string, number> }).filledStock ?? {},
      )) {
        currentStockByType[type] = (currentStockByType[type] ?? 0) + qty;
      }
    }
    const demandByType = Object.fromEntries(
      dashboard.cylinderDemand.map((d) => [d.cylinderType, d.quantity]),
    );
    const periodDays = periodDaysBetween(from, to);
    const stockOutRisk = computeStockOutRisk(currentStockByType, demandByType, periodDays);
    const stockOutInsightsList = stockOutInsights(stockOutRisk);

    const insights: GeneratedInsight[] = [
      ...businessInsightRules({
        ordersComparison,
        revenueComparison,
        udharOutstandingComparison: udharComparison,
        inactiveCustomerCount: inactiveCustomers.length,
        lowStockTypeCount: lowStock.length,
      }),
      ...stockOutInsightsList,
      ...(deliveryAnalytics
        ? [
            ...deliveryInsightRules({
              ordersAssigned: deliveryAnalytics.ordersAssigned,
              delayedCount: deliveryAnalytics.delayedCount,
              reassignedCount: deliveryAnalytics.reassignedCount,
            }),
            ...agentAnomalyRules({ agents: deliveryAnalytics.perAgent }),
          ]
        : []),
      ...(inventoryAdjustmentAnalytics
        ? inventoryAdjustmentInsightRules({
            frequentTargets: inventoryAdjustmentAnalytics.frequentTargetsNamed,
          })
        : []),
    ];

    // Agency-wide insights have no natural entity to link to — point them
    // at the closest existing filtered list page instead (see
    // frontend's insightLinks.ts for the type→route map; `orders_filtered`/
    // `transactions_filtered` also carry this period's from/to so the
    // linked page opens pre-filtered, not just "go look at all orders").
    // yyyy-mm-dd, matching the frontend date-range filter's own format —
    // still a fully valid `new Date(...)` input on the receiving end.
    const periodQuery = `from=${fromIso.slice(0, 10)}&to=${toIso.slice(0, 10)}`;
    const AGENCY_WIDE_LINKS: Record<string, { type: string; id: string }> = {
      business_orders: { type: 'orders_filtered', id: periodQuery },
      business_revenue: { type: 'transactions_filtered', id: periodQuery },
      business_udhar: { type: 'customer_list', id: '' },
      business_low_stock: { type: 'low_stock', id: '' },
      business_inactive_customers: { type: 'customer_list', id: '' },
      business_delivery_delays: { type: 'orders_filtered', id: periodQuery },
      business_reassignment_rate: { type: 'orders_filtered', id: periodQuery },
    };
    for (const insight of insights) {
      if (insight.relatedEntityType || insight.relatedEntityId) continue;
      const link = AGENCY_WIDE_LINKS[insight.type];
      if (!link) continue;
      insight.relatedEntityType = link.type;
      insight.relatedEntityId = link.id;
    }

    const report: BusinessReport = {
      type: 'business',
      period: { from, to },
      previousPeriod: prev,
      sales: { orders: ordersComparison, revenue: revenueComparison, cylindersOrdered: cylindersComparison },
      customers: {
        newCustomers: newCustomersComparison,
        activeCustomers: dashboard.counts.consumers - inactiveCustomers.length,
        inactiveCustomers: inactiveCustomers.slice(0, 20),
        topCustomers: dashboard.topCustomers,
      },
      payments: {
        collections: dashboard.revenue.totalCollected,
        outstandingUdharNow: dashboard.udhar.totalOutstanding,
        netUdharChange: udharComparison,
        paymentVsUdhar: dashboard.paymentVsUdhar,
      },
      delivery: {
        statusBreakdown: statusMap,
        agentPerformance: dashboard.agentPerformance,
        performance: deliveryAnalytics
          ? {
              ordersAssigned: deliveryAnalytics.ordersAssigned,
              delayedCount: deliveryAnalytics.delayedCount,
              reassignedCount: deliveryAnalytics.reassignedCount,
              delayedRate:
                deliveryAnalytics.ordersAssigned > 0
                  ? Math.round((deliveryAnalytics.delayedCount / deliveryAnalytics.ordersAssigned) * 100)
                  : 0,
              reassignmentRate:
                deliveryAnalytics.ordersAssigned > 0
                  ? Math.round((deliveryAnalytics.reassignedCount / deliveryAnalytics.ordersAssigned) * 100)
                  : 0,
            }
          : null,
      },
      inventory: {
        cylindersInStock: dashboard.kpis.cylindersInStock,
        lowStock,
        cylinderDemand: dashboard.cylinderDemand,
        stockOutRisk: stockOutRisk.filter((r) => r.daysUntilStockout != null && r.daysUntilStockout <= 30),
        adjustments: inventoryAdjustmentAnalytics
          ? {
              totalAdjustments: inventoryAdjustmentAnalytics.totalAdjustments,
              netDeltaByType: inventoryAdjustmentAnalytics.netDeltaByType,
              frequentTargets: inventoryAdjustmentAnalytics.frequentTargetsNamed,
            }
          : null,
      },
      management,
      insights,
    };

    await this.insightActions.persist(agencyId, [
      ...insights,
      ...inactiveCustomers.slice(0, 10).map((c) => ({
        type: 'customer_inactive',
        severity: 'warning' as const,
        message: `${c.name} has not ordered for ${c.daysSinceLastOrder} days.`,
        recommendedAction: 'Consider a reminder or checking in with the customer.',
        relatedEntityType: 'customer',
        relatedEntityId: c.customerId,
      })),
    ]);

    return report;
  }

  /**
   * Agency-wide delivery signals for the business report (Delivery Pro
   * only) — both the aggregate rates (deliveryInsightRules) and the
   * per-agent breakdown anomaly detection needs (agentAnomalyRules) come
   * from the same single query, see IntelligenceRepository.
   * getAgencyDeliveryPerformanceByAgent.
   */
  private async buildDeliveryAnalytics(agencyId: string, from: Date, to: Date) {
    const perAgentRaw = await this.intelligence.getAgencyDeliveryPerformanceByAgent(agencyId, from, to);
    const ordersAssigned = perAgentRaw.reduce((sum, a) => sum + a.ordersAssigned, 0);
    const delayedCount = perAgentRaw.reduce((sum, a) => sum + a.delayedCount, 0);
    const reassignedCount = perAgentRaw.reduce((sum, a) => sum + a.reassignedCount, 0);
    const perAgent = perAgentRaw.map((a) => ({
      agentId: a.agentId,
      name: a.name,
      ordersAssigned: a.ordersAssigned,
      cancellationRate: a.ordersAssigned > 0 ? (a.cancelled / a.ordersAssigned) * 100 : 0,
      delayedRate: a.ordersAssigned > 0 ? (a.delayedCount / a.ordersAssigned) * 100 : 0,
      reassignedCount: a.reassignedCount,
    }));
    return { ordersAssigned, delayedCount, reassignedCount, perAgent };
  }

  private async buildInventoryAdjustmentAnalytics(agencyId: string, from: Date, to: Date) {
    const analytics = await this.intelligence.getInventoryAdjustmentAnalytics(agencyId, from, to);
    const frequentTargetsNamed = await Promise.all(
      analytics.frequentTargets.map(async (t) => {
        const user = await this.usersService.findByIdScopedOrNull(t.targetId, agencyId);
        return { ...t, name: user?.name ?? t.targetId };
      }),
    );
    return { ...analytics, frequentTargetsNamed };
  }

  private async computeInactiveCustomers(
    agencyId: string,
    lastOrderDates: { _id: string; lastOrderAt: Date; orderCount: number }[],
  ): Promise<{ customerId: string; name: string; daysSinceLastOrder: number }[]> {
    // Bounded to customers with a meaningful order history (>=2 orders) so
    // a brand-new one-time buyer isn't immediately flagged as "inactive".
    const candidates = lastOrderDates.filter((c) => c.orderCount >= 2);
    if (candidates.length === 0) return [];

    const results = await Promise.all(
      candidates.map(async (c) => {
        const allDates = await this.intelligence.getCustomerAllTimeOrderDates(agencyId, c._id);
        if (allDates.length < 2) return null;
        const gaps: number[] = [];
        for (let i = 1; i < allDates.length; i++)
          gaps.push((allDates[i].getTime() - allDates[i - 1].getTime()) / MS_PER_DAY);
        const typicalGapDays = gaps.reduce((a, b) => a + b, 0) / gaps.length;
        const daysSinceLastOrder = Math.floor((Date.now() - c.lastOrderAt.getTime()) / MS_PER_DAY);
        if (typicalGapDays <= 0 || daysSinceLastOrder <= typicalGapDays * 1.5) return null;
        const customer = await this.usersService.findByIdScopedOrNull(c._id, agencyId);
        if (!customer) return null;
        return { customerId: c._id, name: customer.name, daysSinceLastOrder };
      }),
    );
    return results.filter(
      (r): r is { customerId: string; name: string; daysSinceLastOrder: number } => r !== null,
    );
  }

  private async buildManagementSummary(
    agencyId: string,
    agents: { _id: string; name: string }[],
    from: Date,
    to: Date,
  ): Promise<BusinessReport['management']> {
    if (agents.length === 0) return { agents: [] };
    const attendance = await this.attendanceService.listForAgency(agencyId, { from, to, limit: 1000 });
    const byAgent = new Map<string, { present: number; minutes: number }>();
    for (const rec of attendance.data) {
      const uid = refId(rec.user);
      const stat = byAgent.get(uid) ?? { present: 0, minutes: 0 };
      if (rec.status === 'present' || rec.status === 'late') stat.present += 1;
      stat.minutes += rec.totalWorkingMinutes ?? 0;
      byAgent.set(uid, stat);
    }
    const days = periodDaysBetween(from, to);

    const agentSummaries = await Promise.all(
      agents.map(async (agent) => {
        const stat = byAgent.get(agent._id) ?? { present: 0, minutes: 0 };
        // Safe to call unguarded — buildManagementSummary only runs when
        // hasManagingPro is already true (see generateBusinessReport).
        const targets = await this.performanceTargetsService.listForUser(agencyId, agent._id);
        const relevant = targets.filter((t) => overlapsPeriod(t.periodStart, t.periodEnd, from, to));
        return {
          agentId: agent._id,
          name: agent.name,
          daysPresent: stat.present,
          attendanceRate: Math.round((stat.present / days) * 100),
          totalWorkingMinutes: stat.minutes,
          targets: relevant.map((t) => ({
            metricKey: t.metricKey,
            targetValue: t.targetValue,
            actualValue: t.actualValue,
            achievementPercent: t.achievementPercent,
          })),
        };
      }),
    );
    return { agents: agentSummaries };
  }

  // ---------------------------------------------------------------------
  // Customer report
  // ---------------------------------------------------------------------
  async generateCustomerReport(
    agencyId: string,
    customerId: string,
    range: ReportRange,
  ): Promise<CustomerReport> {
    await this.assertIntelligenceProEnabled(agencyId);
    const customer = await this.usersService.findByIdScopedOrThrow(customerId, agencyId);
    if (customer.role !== Role.CONSUMER) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }

    const { from, to } = resolveRange(range);
    const compare = range.compare !== false;
    const prev = compare ? previousEquivalentRange(from, to) : null;

    const [
      current,
      previous,
      trend,
      cylinderDemand,
      allTimeDates,
      statement,
      netUdharCurrent,
      netUdharPrevious,
    ] = await Promise.all([
      this.intelligence.getCustomerOrderStats(agencyId, customerId, from, to),
      prev ? this.intelligence.getCustomerOrderStats(agencyId, customerId, prev.from, prev.to) : null,
      this.intelligence.getCustomerTrend(agencyId, customerId, from, to),
      this.intelligence.getCustomerCylinderDemand(agencyId, customerId, from, to),
      this.intelligence.getCustomerAllTimeOrderDates(agencyId, customerId),
      this.ledgerService.getCustomerStatement(agencyId, customerId),
      this.intelligence.getLedgerNetChange(agencyId, from, to, customerId),
      prev ? this.intelligence.getLedgerNetChange(agencyId, prev.from, prev.to, customerId) : null,
    ]);

    const currentStatusMap = Object.fromEntries(current.statusBreakdown.map((r) => [r._id, r.count]));
    const previousStatusMap = previous
      ? Object.fromEntries(previous.statusBreakdown.map((r) => [r._id, r.count]))
      : {};

    const avgCylindersCurrent = current.totalOrders > 0 ? current.totalCylinders / current.totalOrders : 0;
    const avgCylindersPrevious =
      previous && previous.totalOrders > 0
        ? previous.totalCylinders / previous.totalOrders
        : previous
          ? 0
          : null;

    const ordersComparison = compareMetric(current.totalOrders, previous ? previous.totalOrders : null);
    const cylindersComparison = compareMetric(
      current.totalCylinders,
      previous ? previous.totalCylinders : null,
    );
    const avgOrderSizeComparison = compareMetric(avgCylindersCurrent, avgCylindersPrevious);
    const udharComparison = compareMetric(netUdharCurrent, netUdharPrevious ?? null);

    let typicalGapDays: number | null = null;
    let daysSinceLastOrder: number | null = null;
    if (allTimeDates.length >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < allTimeDates.length; i++)
        gaps.push((allTimeDates[i].getTime() - allTimeDates[i - 1].getTime()) / MS_PER_DAY);
      typicalGapDays = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    }
    if (allTimeDates.length >= 1) {
      daysSinceLastOrder = Math.floor(
        (Date.now() - allTimeDates[allTimeDates.length - 1].getTime()) / MS_PER_DAY,
      );
    }

    const insights = customerInsightRules({
      ordersComparison,
      avgOrderSizeComparison,
      udharComparison,
      daysSinceLastOrder,
      typicalGapDays,
    }).map((i) => ({ ...i, relatedEntityType: 'customer', relatedEntityId: customerId }));

    await this.insightActions.persist(agencyId, insights);

    const orderingPattern = this.buildOrderingPattern(cylinderDemand, allTimeDates, typicalGapDays);

    return {
      type: 'customer',
      entity: {
        customerId: customer._id,
        name: customer.name,
        phone: customer.phone,
        status: customer.isActive ? 'active' : 'inactive',
      },
      period: { from, to },
      previousPeriod: prev,
      orders: {
        total: ordersComparison,
        cylinders: cylindersComparison,
        avgCylindersPerOrder: avgOrderSizeComparison,
        statusBreakdown: currentStatusMap,
        previousStatusBreakdown: previousStatusMap,
      },
      financial: {
        totalBilled: current.totalBilled,
        totalCollected: current.totalCollected,
        outstandingUdhar: statement.currentBalance,
        udharLimit: statement.udharLimit,
        netUdharChange: udharComparison,
      },
      delivery: {
        completed:
          (currentStatusMap[OrderStatus.DELIVERED] ?? 0) + (currentStatusMap[OrderStatus.COMPLETED] ?? 0),
        partial: currentStatusMap[OrderStatus.PARTIAL_DELIVERY] ?? 0,
        cancelled: currentStatusMap[OrderStatus.CANCELLED] ?? 0,
      },
      trend: toTrendDto(trend),
      cylinderDemand: cylinderDemand.map((c) => ({ cylinderType: c._id, quantity: c.quantity })),
      orderingPattern,
      insights,
    };
  }

  /**
   * Purely descriptive (no clustering/ML) — dominant cylinder type this
   * period, the same typical-gap figure already computed for the
   * inactivity check, and the most common weekday across the customer's
   * all-time order history. Any field is null when there isn't enough
   * history yet rather than a misleading guess.
   */
  private buildOrderingPattern(
    cylinderDemand: { _id: string; quantity: number }[],
    allTimeDates: Date[],
    typicalGapDays: number | null,
  ): CustomerReport['orderingPattern'] {
    const preferredCylinderType = cylinderDemand.length > 0 ? cylinderDemand[0]._id : null;

    let mostCommonWeekday: string | null = null;
    if (allTimeDates.length >= 3) {
      const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const counts = new Array(7).fill(0);
      for (const d of allTimeDates) counts[d.getDay()]++;
      const maxIndex = counts.indexOf(Math.max(...counts));
      mostCommonWeekday = WEEKDAYS[maxIndex];
    }

    return {
      preferredCylinderType,
      avgIntervalDays: typicalGapDays != null ? Math.round(typicalGapDays) : null,
      mostCommonWeekday,
    };
  }

  // ---------------------------------------------------------------------
  // Delivery agent report
  // ---------------------------------------------------------------------
  async generateAgentReport(agencyId: string, agentId: string, range: ReportRange): Promise<AgentReport> {
    await this.assertIntelligenceProEnabled(agencyId);
    const agent = await this.usersService.findByIdScopedOrThrow(agentId, agencyId);
    if (agent.role !== Role.DELIVERY_AGENT) {
      throw new ConflictAppException('NOT_A_DELIVERY_AGENT', 'This user is not a delivery agent.');
    }

    const { from, to } = resolveRange(range);
    const compare = range.compare !== false;
    const prev = compare ? previousEquivalentRange(from, to) : null;

    const [current, previous, trend, hasManagingPro] = await Promise.all([
      this.intelligence.getAgentOrderStats(agencyId, agentId, from, to),
      prev ? this.intelligence.getAgentOrderStats(agencyId, agentId, prev.from, prev.to) : null,
      this.intelligence.getAgentTrend(agencyId, agentId, from, to),
      this.agenciesService.hasFeature(agencyId, 'managingPro'),
    ]);

    const currentStatusMap = Object.fromEntries(current.statusBreakdown.map((r) => [r._id, r.count]));
    const previousStatusMap = previous
      ? Object.fromEntries(previous.statusBreakdown.map((r) => [r._id, r.count]))
      : {};

    const deliveredCurrent =
      (currentStatusMap[OrderStatus.DELIVERED] ?? 0) + (currentStatusMap[OrderStatus.COMPLETED] ?? 0);
    const deliveredPrevious = previous
      ? (previousStatusMap[OrderStatus.DELIVERED] ?? 0) + (previousStatusMap[OrderStatus.COMPLETED] ?? 0)
      : null;

    const completionRateCurrent =
      current.ordersAssigned > 0 ? (deliveredCurrent / current.ordersAssigned) * 100 : 0;
    const completionRatePrevious =
      previous && previous.ordersAssigned > 0
        ? ((deliveredPrevious ?? 0) / previous.ordersAssigned) * 100
        : previous
          ? 0
          : null;

    const ordersAssignedComparison = compareMetric(
      current.ordersAssigned,
      previous ? previous.ordersAssigned : null,
    );
    const cylindersDeliveredComparison = compareMetric(
      current.cylindersDelivered,
      previous ? previous.cylindersDelivered : null,
    );
    const completionRateComparison = compareMetric(completionRateCurrent, completionRatePrevious);

    let attendance: AgentReport['attendance'] = null;
    let attendanceRateComparison: MetricComparison | null = null;
    if (hasManagingPro) {
      const [attCurrent, attPrevious] = await Promise.all([
        this.attendanceService.listForAgency(agencyId, { userId: agentId, from, to, limit: 500 }),
        prev
          ? this.attendanceService.listForAgency(agencyId, {
              userId: agentId,
              from: prev.from,
              to: prev.to,
              limit: 500,
            })
          : null,
      ]);
      const isPresentDay = (r: { status: string }) => r.status === 'present' || r.status === 'late';
      const days = periodDaysBetween(from, to);
      const daysPresent = attCurrent.data.filter(isPresentDay).length;
      const attendanceRate = Math.round((daysPresent / days) * 100);
      const totalWorkingMinutes = attCurrent.data.reduce((sum, r) => sum + (r.totalWorkingMinutes ?? 0), 0);
      attendance = { daysPresent, periodDays: days, attendanceRate, totalWorkingMinutes };

      if (attPrevious && prev) {
        const prevDays = periodDaysBetween(prev.from, prev.to);
        const prevPresent = attPrevious.data.filter(isPresentDay).length;
        const prevRate = Math.round((prevPresent / prevDays) * 100);
        attendanceRateComparison = compareMetric(attendanceRate, prevRate);
      }
    }

    const targetsRaw = hasManagingPro
      ? await this.performanceTargetsService.listForUser(agencyId, agentId)
      : [];
    const targets = targetsRaw.filter((t) => overlapsPeriod(t.periodStart, t.periodEnd, from, to));
    const targetSummaries = targets.map((t) => ({
      metricKey: t.metricKey,
      period: t.period,
      targetValue: t.targetValue,
      actualValue: t.actualValue,
      achievementPercent: t.achievementPercent,
    }));

    const insights = agentInsightRules({
      targets: targetSummaries,
      completionRateComparison,
      attendanceRateComparison,
    }).map((i) => ({ ...i, relatedEntityType: 'delivery_agent', relatedEntityId: agentId }));

    await this.insightActions.persist(agencyId, insights);

    return {
      type: 'agent',
      entity: { agentId: agent._id, name: agent.name, phone: agent.phone },
      period: { from, to },
      previousPeriod: prev,
      delivery: {
        ordersAssigned: ordersAssignedComparison,
        cylindersDelivered: cylindersDeliveredComparison,
        completed: deliveredCurrent,
        partial: currentStatusMap[OrderStatus.PARTIAL_DELIVERY] ?? 0,
        cancelled: currentStatusMap[OrderStatus.CANCELLED] ?? 0,
        completionRate: completionRateComparison,
        statusBreakdown: currentStatusMap,
        totalCollected: current.totalCollected,
      },
      attendance,
      targets: targetSummaries,
      trend: toTrendDto(trend),
      insights,
    };
  }
}
