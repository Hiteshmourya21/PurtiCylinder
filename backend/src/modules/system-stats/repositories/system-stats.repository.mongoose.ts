import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import { Agency, AgencyDocument } from '../../agencies/schemas/agency.schema';
import { Order, OrderDocument } from '../../orders/schemas/order.schema';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { Warehouse, WarehouseDocument } from '../../warehouses/schemas/warehouse.schema';
import { AgencyRow, DatabaseSize, OrderGroup, SystemStatsRepository } from './system-stats.repository';

/** Adds up the numbers in a { "14.2": 3 } object. */
const sumOf = (field: string) => ({
  $sum: { $map: { input: { $objectToArray: { $ifNull: [field, {}] } }, in: '$$this.v' } },
});

const countSince = (date: Date) => ({ $sum: { $cond: [{ $gte: ['$createdAt', date] }, 1, 0] } });

@Injectable()
export class MongooseSystemStatsRepository implements SystemStatsRepository {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Agency.name) private readonly agencyModel: Model<AgencyDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(Warehouse.name) private readonly warehouseModel: Model<WarehouseDocument>,
  ) {}

  async databaseSize(): Promise<DatabaseSize> {
    const db = this.connection.db!;
    const [total, names] = await Promise.all([
      db.command({ dbStats: 1 }),
      db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray(),
    ]);
    const collections = await Promise.all(
      names
        .filter(({ name }) => !name.startsWith('system.'))
        .map(async ({ name }) => {
          const [stats] = await db
            .collection(name)
            .aggregate([{ $collStats: { storageStats: {} } }])
            .toArray();
          const { count, size, totalIndexSize } = stats.storageStats;
          return { name, records: count, bytes: size + totalIndexSize };
        }),
    );
    return {
      dataBytes: total.dataSize,
      indexBytes: total.indexSize,
      diskBytes: total.storageSize + total.indexSize,
      records: total.objects,
      collections,
    };
  }

  agencies(): Promise<AgencyRow[]> {
    return this.agencyModel.aggregate([
      { $match: { isArchived: { $ne: true } } },
      { $lookup: { from: 'plans', localField: 'plan', foreignField: '_id', as: 'plan' } },
      {
        $project: {
          _id: 0,
          id: '$_id',
          name: 1,
          isActive: { $ne: ['$subscriptionStatus', 'suspended'] },
          planName: { $ifNull: [{ $first: '$plan.name' }, null] },
          createdAt: { $ifNull: ['$createdAt', null] },
        },
      },
    ]);
  }

  users() {
    return this.userModel.aggregate([
      {
        $group: {
          _id: { agency: '$agency', role: '$role' },
          count: { $sum: { $cond: [{ $eq: ['$isActive', false] }, 0, 1] } },
          // Below zero is money paid ahead, which must not hide someone else's debt.
          udhar: { $sum: { $max: ['$udharBalanceCache', 0] } },
        },
      },
      { $project: { _id: 0, agencyId: '$_id.agency', role: '$_id.role', count: 1, udhar: 1 } },
    ]);
  }

  orders(dayStart: Date, monthStart: Date): Promise<OrderGroup[]> {
    return this.orderModel.aggregate([
      {
        $group: {
          _id: { agency: '$agency', status: '$status' },
          count: { $sum: 1 },
          today: countSince(dayStart),
          thisMonth: countSince(monthStart),
          value: { $sum: '$totalAmount' },
          collected: { $sum: '$amountCollected' },
        },
      },
      {
        $project: {
          _id: 0,
          agencyId: '$_id.agency',
          status: '$_id.status',
          count: 1,
          today: 1,
          thisMonth: 1,
          value: 1,
          collected: 1,
        },
      },
    ]);
  }

  ordersByMonth(from: Date) {
    return this.orderModel.aggregate([
      { $match: { createdAt: { $gte: from }, status: { $ne: OrderStatus.CANCELLED } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          orders: { $sum: 1 },
        },
      },
      { $project: { _id: 0, month: '$_id', orders: 1 } },
    ]);
  }

  async cylindersDelivered(): Promise<number> {
    const [row] = await this.orderModel.aggregate([
      { $match: { status: { $in: [OrderStatus.DELIVERED, OrderStatus.COMPLETED] } } },
      { $group: { _id: null, total: { $sum: sumOf('$originQuantity') } } },
    ]);
    return row?.total ?? 0;
  }

  async godowns() {
    const [row] = await this.warehouseModel.aggregate([
      { $match: { isActive: { $ne: false } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          full: { $sum: sumOf('$filledStock') },
          empty: { $sum: sumOf('$emptyStock') },
        },
      },
    ]);
    return { count: row?.count ?? 0, full: row?.full ?? 0, empty: row?.empty ?? 0 };
  }
}
