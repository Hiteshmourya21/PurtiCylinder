import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { WarehousesService } from '../warehouses/warehouses.service';
import { LedgerService } from '../ledger/ledger.service';
import { ANALYTICS_REPOSITORY, AnalyticsRepository } from './repositories/analytics.repository';

export interface AnalyticsFilters {
  from?: string;
  to?: string;
}

function defaultRange(filters: AnalyticsFilters) {
  const to = filters.to ? new Date(filters.to) : new Date();
  const from = filters.from ? new Date(filters.from) : new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from, to };
}

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(ANALYTICS_REPOSITORY) private readonly analytics: AnalyticsRepository,
    private readonly warehousesService: WarehousesService,
    private readonly ledgerService: LedgerService,
  ) {}

  async getDashboard(agencyId: string, filters: AnalyticsFilters = {}) {
    const { from, to } = defaultRange(filters);

    const [raw, warehouses, udhar, lowStock] = await Promise.all([
      this.analytics.getDashboardRawData(agencyId, from, to),
      this.warehousesService.listByAgency(agencyId),
      this.ledgerService.getOutstandingTotal(agencyId),
      this.warehousesService.getLowStockSummary(agencyId),
    ]);
    const {
      ordersByStatusAll,
      revenueAgg,
      consumerCount,
      agentCount,
      ordersOverTime,
      cylinderDemand,
      paymentVsUdhar,
      topCustomers,
      agentPerformance,
      activeDeliveries,
    } = raw;

    const ordersByStatus = Object.fromEntries(ordersByStatusAll.map((row) => [row._id, row.count]));
    const totalOrders = ordersByStatusAll.reduce((sum, r) => sum + r.count, 0);
    const totalFilledStock = warehouses.reduce((sum: number, w: any) => {
      const stockValues = Object.values(w.filledStock ?? {}) as number[];
      return sum + stockValues.reduce((a, b) => a + b, 0);
    }, 0);

    return {
      range: { from, to },
      kpis: {
        totalOrders,
        pendingOrders: ordersByStatus[OrderStatus.PENDING] ?? 0,
        activeDeliveries,
        completedDeliveries: (ordersByStatus[OrderStatus.DELIVERED] ?? 0) + (ordersByStatus[OrderStatus.COMPLETED] ?? 0),
        pendingVerification: ordersByStatus[OrderStatus.DELIVERED] ?? 0,
        revenue: revenueAgg[0]?.totalCollected ?? 0,
        udharOutstanding: udhar.totalOutstanding,
        cylindersInStock: totalFilledStock,
      },
      ordersByStatus,
      revenue: {
        totalCollected: revenueAgg[0]?.totalCollected ?? 0,
        totalOrdered: revenueAgg[0]?.totalOrdered ?? 0,
      },
      counts: { consumers: consumerCount, deliveryAgents: agentCount, warehouses: warehouses.length },
      warehouses,
      udhar,
      lowStock,
      ordersOverTime: ordersOverTime.map((r) => ({ date: r._id, orders: r.orders, revenue: r.revenue })),
      cylinderDemand: cylinderDemand.map((r) => ({ cylinderType: r._id, quantity: r.quantity })),
      paymentVsUdhar: Object.fromEntries(paymentVsUdhar.map((r) => [r._id, r.amount])),
      topCustomers: topCustomers.map((c: any) => ({
        customerId: c._id,
        name: c.name,
        phone: c.phone,
        orderCount: c.orderCount,
        totalSpent: c.totalSpent,
      })),
      agentPerformance: agentPerformance.map((a: any) => ({
        agentId: a._id,
        name: a.agentName,
        deliveredCount: a.deliveredCount,
        totalCollected: a.totalCollected,
      })),
    };
  }

  /**
   * Growth vs. the immediately preceding period of the same length (e.g. last
   * 30 days vs. the 30 days before that) — a plain percentage delta per KPI
   * rather than a chart, since "how much did we grow" is a headline number,
   * not a trend line.
   */
  async getPeriodComparison(agencyId: string, filters: AnalyticsFilters = {}) {
    const { from, to } = defaultRange(filters);
    const spanMs = to.getTime() - from.getTime();
    const previousTo = new Date(from.getTime() - 1);
    const previousFrom = new Date(previousTo.getTime() - spanMs);

    const [current, previous] = await Promise.all([
      this.analytics.getPeriodSummary(agencyId, from, to),
      this.analytics.getPeriodSummary(agencyId, previousFrom, previousTo),
    ]);

    const pctChange = (curr: number, prev: number): number | null => {
      if (prev === 0) return curr === 0 ? 0 : null; // null = "new" (no baseline to compare against)
      return ((curr - prev) / prev) * 100;
    };

    return {
      currentRange: { from, to },
      previousRange: { from: previousFrom, to: previousTo },
      current,
      previous,
      changePct: {
        orders: pctChange(current.orders, previous.orders),
        revenue: pctChange(current.revenue, previous.revenue),
        newCustomers: pctChange(current.newCustomers, previous.newCustomers),
        cylindersOrdered: pctChange(current.cylindersOrdered, previous.cylindersOrdered),
      },
    };
  }

  /**
   * Current usage against each of the plan's enforceable limits (see
   * frontend module/platform/plans/constant/planKeys.ts KNOWN_LIMIT_KEYS) —
   * keyed identically to the limits themselves so the admin-facing plan
   * page can pair `usage[key]` with `limits[key]` directly, no mapping
   * table needed. `maxOrdersPerMonth` is measured for the current calendar
   * month to date, resetting naturally each month.
   */
  async getUsage(agencyId: string) {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [warehouses, usage] = await Promise.all([
      this.warehousesService.listByAgency(agencyId),
      this.analytics.getUsageRawData(agencyId, startOfMonth),
    ]);

    return {
      maxWarehouses: warehouses.length,
      maxDeliveryAgents: usage.deliveryAgents,
      maxConsumers: usage.consumers,
      maxOrdersPerMonth: usage.ordersThisMonth,
    };
  }
}
