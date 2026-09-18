import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../../orders/schemas/order.schema';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import {
  AgentWorkloadRow,
  DelayedOrderRow,
  DeliverySlaRepository,
  OpsSummary,
} from './delivery-sla.repository';

const ACTIVE_STATUSES = [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY];
const IN_FLIGHT_STATUSES = [OrderStatus.ASSIGNED, ...ACTIVE_STATUSES];

@Injectable()
export class MongooseDeliverySlaRepository implements DeliverySlaRepository {
  constructor(@InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>) {}

  async getOpsSummary(agencyId: string): Promise<OpsSummary> {
    const now = new Date();
    const [pendingCount, assignedCount, activeCount, delayedCount] = await Promise.all([
      this.orderModel.countDocuments({ agency: agencyId, status: OrderStatus.PENDING }),
      this.orderModel.countDocuments({ agency: agencyId, status: OrderStatus.ASSIGNED }),
      this.orderModel.countDocuments({ agency: agencyId, status: { $in: ACTIVE_STATUSES } }),
      this.orderModel.countDocuments({
        agency: agencyId,
        status: { $in: IN_FLIGHT_STATUSES },
        promisedDeliveryBy: { $lt: now },
      }),
    ]);
    return { pendingCount, assignedCount, activeCount, delayedCount };
  }

  async getAgentWorkload(agencyId: string): Promise<AgentWorkloadRow[]> {
    return this.orderModel.aggregate([
      { $match: { agency: agencyId, status: { $in: IN_FLIGHT_STATUSES }, deliveryAgent: { $ne: null } } },
      { $group: { _id: '$deliveryAgent', activeOrderCount: { $sum: 1 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'agent' } },
      { $unwind: '$agent' },
      { $project: { _id: 0, agentId: '$_id', name: '$agent.name', activeOrderCount: 1 } },
      { $sort: { activeOrderCount: -1 } },
    ]);
  }

  async findDelayedUnflagged(agencyId: string, now: Date): Promise<DelayedOrderRow[]> {
    // `promisedDeliveryBy: { $lt: now }` already excludes null (Mongo never
    // matches null against $lt) — non-null here is guaranteed, TS just can't
    // see it through the filter.
    const rows = await this.orderModel
      .find({
        agency: agencyId,
        status: { $in: IN_FLIGHT_STATUSES },
        promisedDeliveryBy: { $lt: now },
        delayFlaggedAt: null,
      })
      .select('consumer deliveryAgent priority promisedDeliveryBy')
      .lean();
    return rows as unknown as DelayedOrderRow[];
  }

  async markDelayFlagged(orderId: string, flaggedAt: Date): Promise<void> {
    await this.orderModel.findByIdAndUpdate(orderId, { delayFlaggedAt: flaggedAt });
  }
}
