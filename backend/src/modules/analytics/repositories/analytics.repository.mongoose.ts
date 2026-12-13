import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../../orders/schemas/order.schema';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { decryptUserPii } from '../../users/schemas/user-pii.plugin';
import { Role } from '../../../common/enums/role.enum';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import { AnalyticsRepository, DashboardRawData, PeriodSummary, UsageRawData } from './analytics.repository';

@Injectable()
export class MongooseAnalyticsRepository implements AnalyticsRepository {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async getDashboardRawData(agencyId: string, from: Date, to: Date): Promise<DashboardRawData> {
    const rangeMatch = { agency: agencyId, createdAt: { $gte: from, $lte: to } };

    const [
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
    ] = await Promise.all([
      // Orders by status is a current-state breakdown, not date-ranged.
      this.orderModel.aggregate([
        { $match: { agency: agencyId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      this.orderModel.aggregate([
        { $match: rangeMatch },
        {
          $group: {
            _id: null,
            totalCollected: { $sum: '$amountCollected' },
            totalOrdered: { $sum: '$totalAmount' },
          },
        },
      ]),
      this.userModel.countDocuments({ agency: agencyId, role: Role.CONSUMER }),
      this.userModel.countDocuments({ agency: agencyId, role: Role.DELIVERY_AGENT }),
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
        {
          $group: {
            _id: '$deliveryAgent',
            deliveredCount: { $sum: 1 },
            totalCollected: { $sum: '$amountCollected' },
          },
        },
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

    return {
      ordersByStatusAll,
      revenueAgg,
      consumerCount,
      agentCount,
      ordersOverTime,
      cylinderDemand,
      paymentVsUdhar,
      // Raw $lookup bypasses the User schema plugin: decrypt the projected phone.
      topCustomers: topCustomers.map((row: any) => decryptUserPii(row)),
      agentPerformance,
      activeDeliveries,
    };
  }

  async getPeriodSummary(agencyId: string, from: Date, to: Date): Promise<PeriodSummary> {
    const rangeMatch = { agency: agencyId, createdAt: { $gte: from, $lte: to } };
    const [orderAgg, newCustomers, cylinderAgg] = await Promise.all([
      this.orderModel.aggregate([
        { $match: rangeMatch },
        { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$amountCollected' } } },
      ]),
      this.userModel.countDocuments({
        agency: agencyId,
        role: Role.CONSUMER,
        createdAt: { $gte: from, $lte: to },
      }),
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
  }

  async getUsageRawData(agencyId: string, startOfMonth: Date): Promise<UsageRawData> {
    const [deliveryAgents, consumers, ordersThisMonth] = await Promise.all([
      this.userModel.countDocuments({ agency: agencyId, role: Role.DELIVERY_AGENT }),
      this.userModel.countDocuments({ agency: agencyId, role: Role.CONSUMER }),
      this.orderModel.countDocuments({ agency: agencyId, createdAt: { $gte: startOfMonth } }),
    ]);
    return { deliveryAgents, consumers, ordersThisMonth };
  }
}
