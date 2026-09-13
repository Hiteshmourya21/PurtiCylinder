import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Role } from '../../common/enums/role.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { WarehousesService } from '../warehouses/warehouses.service';
import { LedgerService } from '../ledger/ledger.service';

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
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly warehousesService: WarehousesService,
    private readonly ledgerService: LedgerService,
  ) {}

  async getDashboard(agencyId: string, filters: AnalyticsFilters = {}) {
    const agencyObjectId = new Types.ObjectId(agencyId);
    const { from, to } = defaultRange(filters);
    const rangeMatch = { agency: agencyObjectId, createdAt: { $gte: from, $lte: to } };

    const [
      ordersByStatusAll,
      revenueAgg,
      consumerCount,
      agentCount,
      warehouses,
      udhar,
      lowStock,
      ordersOverTime,
      cylinderDemand,
      paymentVsUdhar,
      topCustomers,
      agentPerformance,
      activeDeliveries,
    ] = await Promise.all([
      // Orders by status is a current-state breakdown, not date-ranged.
      this.orderModel.aggregate([
        { $match: { agency: agencyObjectId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      this.orderModel.aggregate([
        { $match: rangeMatch },
        { $group: { _id: null, totalCollected: { $sum: '$amountCollected' }, totalOrdered: { $sum: '$totalAmount' } } },
      ]),
      this.userModel.countDocuments({ agency: agencyId, role: Role.CONSUMER }),
      this.userModel.countDocuments({ agency: agencyId, role: Role.DELIVERY_AGENT }),
      this.warehousesService.listByAgency(agencyId),
      this.ledgerService.getOutstandingTotal(agencyId),
      this.warehousesService.getLowStockSummary(agencyId),
      this.orderModel.aggregate([
        { $match: rangeMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            orders: { $sum: 1 },
            revenue: { $sum: '$amountCollected' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      this.orderModel.aggregate([
        { $match: rangeMatch },
        { $project: { originQuantity: { $objectToArray: '$originQuantity' } } },
        { $unwind: '$originQuantity' },
        { $group: { _id: '$originQuantity.k', quantity: { $sum: '$originQuantity.v' } } },
        { $sort: { quantity: -1 } },
      ]),
      this.orderModel.aggregate([
        { $match: rangeMatch },
        { $unwind: { path: '$paymentHistory', preserveNullAndEmptyArrays: false } },
        { $group: { _id: '$paymentHistory.method', amount: { $sum: '$paymentHistory.amount' } } },
      ]),
      this.orderModel.aggregate([
        { $match: rangeMatch },
        { $group: { _id: '$consumer', orderCount: { $sum: 1 }, totalSpent: { $sum: '$amountCollected' } } },
        { $sort: { totalSpent: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'customer' } },
        { $unwind: '$customer' },
        { $project: { name: '$customer.name', phone: '$customer.phone', orderCount: 1, totalSpent: 1 } },
      ]),
      this.orderModel.aggregate([
        {
          $match: {
            ...rangeMatch,
            deliveryAgent: { $ne: null },
            status: { $in: [OrderStatus.DELIVERED, OrderStatus.COMPLETED] },
          },
        },
        { $group: { _id: '$deliveryAgent', deliveredCount: { $sum: 1 }, totalCollected: { $sum: '$amountCollected' } } },
        { $sort: { deliveredCount: -1 } },
        { $limit: 10 },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'agent' } },
        { $unwind: '$agent' },
        { $project: { deliveredCount: 1, totalCollected: 1, agentName: '$agent.name' } },
      ]),
      this.orderModel.countDocuments({
        agency: agencyId,
        status: { $in: [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY] },
      }),
    ]);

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
    const agencyObjectId = new Types.ObjectId(agencyId);
    const { from, to } = defaultRange(filters);
    const spanMs = to.getTime() - from.getTime();
    const previousTo = new Date(from.getTime() - 1);
    const previousFrom = new Date(previousTo.getTime() - spanMs);

    const summarize = async (rangeFrom: Date, rangeTo: Date) => {
      const rangeMatch = { agency: agencyObjectId, createdAt: { $gte: rangeFrom, $lte: rangeTo } };
      const [orderAgg, newCustomers, cylinderAgg] = await Promise.all([
        this.orderModel.aggregate([
          { $match: rangeMatch },
          { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$amountCollected' } } },
        ]),
        this.userModel.countDocuments({ agency: agencyId, role: Role.CONSUMER, createdAt: { $gte: rangeFrom, $lte: rangeTo } }),
        this.orderModel.aggregate([
          { $match: rangeMatch },
          { $project: { originQuantity: { $objectToArray: '$originQuantity' } } },
          { $unwind: '$originQuantity' },
          { $group: { _id: null, quantity: { $sum: '$originQuantity.v' } } },
        ]),
      ]);
      return {
        orders: orderAgg[0]?.orders ?? 0,
        revenue: orderAgg[0]?.revenue ?? 0,
        newCustomers,
        cylindersOrdered: cylinderAgg[0]?.quantity ?? 0,
      };
    };

    const [current, previous] = await Promise.all([summarize(from, to), summarize(previousFrom, previousTo)]);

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

    const [warehouses, deliveryAgents, consumers, ordersThisMonth] = await Promise.all([
      this.warehousesService.listByAgency(agencyId),
      this.userModel.countDocuments({ agency: agencyId, role: Role.DELIVERY_AGENT }),
      this.userModel.countDocuments({ agency: agencyId, role: Role.CONSUMER }),
      this.orderModel.countDocuments({ agency: agencyId, createdAt: { $gte: startOfMonth } }),
    ]);

    return {
      maxWarehouses: warehouses.length,
      maxDeliveryAgents: deliveryAgents,
      maxConsumers: consumers,
      maxOrdersPerMonth: ordersThisMonth,
    };
  }
}
