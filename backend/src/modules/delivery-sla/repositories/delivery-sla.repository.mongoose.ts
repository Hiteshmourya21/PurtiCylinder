import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../../orders/schemas/order.schema';
import { OrderEvent, OrderEventDocument, OrderEventType } from '../../orders/schemas/order-event.schema';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import {
  AgentPerformanceMetrics,
  AgentWorkloadRow,
  AreaPerformanceRow,
  DelayedOrderRow,
  DeliverySlaRepository,
  ExceptionOrderRow,
  OpsSummary,
} from './delivery-sla.repository';

const ACTIVE_STATUSES = [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY];
const IN_FLIGHT_STATUSES = [OrderStatus.ASSIGNED, ...ACTIVE_STATUSES];

@Injectable()
export class MongooseDeliverySlaRepository implements DeliverySlaRepository {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(OrderEvent.name) private readonly orderEventModel: Model<OrderEventDocument>,
  ) {}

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

  private toExceptionRows(match: Record<string, unknown>, limit: number) {
    return this.orderModel.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $limit: limit },
      { $lookup: { from: 'users', localField: 'consumer', foreignField: '_id', as: 'consumer' } },
      { $unwind: '$consumer' },
      { $lookup: { from: 'users', localField: 'deliveryAgent', foreignField: '_id', as: 'agent' } },
      { $unwind: { path: '$agent', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          consumerName: '$consumer.name',
          deliveryAgentName: '$agent.name',
          status: 1,
          priority: 1,
          promisedDeliveryBy: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ]) as unknown as Promise<ExceptionOrderRow[]>;
  }

  findUnassignedOrders(agencyId: string, limit: number): Promise<ExceptionOrderRow[]> {
    return this.toExceptionRows({ agency: agencyId, status: OrderStatus.PENDING }, limit);
  }

  findDelayedOrders(agencyId: string, limit: number): Promise<ExceptionOrderRow[]> {
    return this.toExceptionRows(
      { agency: agencyId, status: { $in: IN_FLIGHT_STATUSES }, delayFlaggedAt: { $ne: null } },
      limit,
    );
  }

  findApproachingSlaOrders(
    agencyId: string,
    withinMinutes: number,
    limit: number,
  ): Promise<ExceptionOrderRow[]> {
    const now = new Date();
    const horizon = new Date(now.getTime() + withinMinutes * 60_000);
    return this.toExceptionRows(
      {
        agency: agencyId,
        status: { $in: IN_FLIGHT_STATUSES },
        priority: { $in: ['high', 'urgent'] },
        promisedDeliveryBy: { $gte: now, $lte: horizon },
      },
      limit,
    );
  }

  findRecentFailedOrPartial(agencyId: string, since: Date, limit: number): Promise<ExceptionOrderRow[]> {
    return this.toExceptionRows(
      {
        agency: agencyId,
        status: { $in: [OrderStatus.CANCELLED, OrderStatus.PARTIAL_DELIVERY] },
        updatedAt: { $gte: since },
      },
      limit,
    );
  }

  async getAgentPerformance(
    agencyId: string,
    agentId: string,
    from: Date,
    to: Date,
  ): Promise<AgentPerformanceMetrics> {
    const match = { agency: agencyId, deliveryAgent: agentId, createdAt: { $gte: from, $lt: to } };

    const [[facetResult], reassignedCount] = await Promise.all([
      this.orderModel.aggregate([
        { $match: match },
        {
          $facet: {
            total: [{ $count: 'count' }],
            statusCounts: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            delayed: [{ $match: { delayFlaggedAt: { $ne: null } } }, { $count: 'count' }],
            completion: [
              { $match: { status: { $in: [OrderStatus.DELIVERED, OrderStatus.COMPLETED] } } },
              {
                $project: {
                  minutes: { $divide: [{ $subtract: ['$updatedAt', '$createdAt'] }, 60_000] },
                  onTime: {
                    $cond: [
                      { $eq: ['$promisedDeliveryBy', null] },
                      null,
                      { $lte: ['$updatedAt', '$promisedDeliveryBy'] },
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  avgMinutes: { $avg: '$minutes' },
                  onTimeEligible: { $sum: { $cond: [{ $eq: ['$onTime', null] }, 0, 1] } },
                  onTimeCount: { $sum: { $cond: [{ $eq: ['$onTime', true] }, 1, 0] } },
                },
              },
            ],
          },
        },
      ]),
      this.orderEventModel.countDocuments({
        agency: agencyId,
        type: OrderEventType.REASSIGNED,
        createdAt: { $gte: from, $lt: to },
        $or: [{ 'metadata.previousAgentId': agentId }, { 'metadata.newAgentId': agentId }],
      }),
    ]);

    const statusMap = Object.fromEntries((facetResult?.statusCounts ?? []).map((r: any) => [r._id, r.count]));
    const ordersAssigned = facetResult?.total?.[0]?.count ?? 0;
    const delivered = (statusMap[OrderStatus.DELIVERED] ?? 0) + (statusMap[OrderStatus.COMPLETED] ?? 0);
    const partial = statusMap[OrderStatus.PARTIAL_DELIVERY] ?? 0;
    const cancelled = statusMap[OrderStatus.CANCELLED] ?? 0;
    const completion = facetResult?.completion?.[0];
    const onTimeEligible = completion?.onTimeEligible ?? 0;

    const pct = (n: number) => (ordersAssigned > 0 ? Math.round((n / ordersAssigned) * 100) : 0);

    return {
      ordersAssigned,
      delivered,
      partial,
      cancelled,
      successfulDeliveryRate: pct(delivered),
      partialDeliveryRate: pct(partial),
      failedDeliveryRate: pct(cancelled),
      avgCompletionMinutes: completion?.avgMinutes != null ? Math.round(completion.avgMinutes) : null,
      onTimeDeliveryRate:
        onTimeEligible > 0 ? Math.round((completion.onTimeCount / onTimeEligible) * 100) : null,
      delayedCount: facetResult?.delayed?.[0]?.count ?? 0,
      reassignedCount,
    };
  }

  async getAreaPerformance(agencyId: string, from: Date, to: Date): Promise<AreaPerformanceRow[]> {
    const rows = await this.orderModel.aggregate([
      { $match: { agency: agencyId, createdAt: { $gte: from, $lt: to } } },
      {
        $project: {
          area: 1,
          delayFlaggedAt: 1,
          isDelivered: { $in: ['$status', [OrderStatus.DELIVERED, OrderStatus.COMPLETED]] },
          isCancelled: { $eq: ['$status', OrderStatus.CANCELLED] },
          completionMinutes: { $divide: [{ $subtract: ['$updatedAt', '$createdAt'] }, 60_000] },
          hasDeadline: { $ne: ['$promisedDeliveryBy', null] },
          wasOnTime: { $lte: ['$updatedAt', '$promisedDeliveryBy'] },
        },
      },
      {
        $group: {
          _id: '$area',
          ordersAssigned: { $sum: 1 },
          delivered: { $sum: { $cond: ['$isDelivered', 1, 0] } },
          cancelled: { $sum: { $cond: ['$isCancelled', 1, 0] } },
          delayedCount: { $sum: { $cond: [{ $ne: ['$delayFlaggedAt', null] }, 1, 0] } },
          completionMinutesSum: { $sum: { $cond: ['$isDelivered', '$completionMinutes', 0] } },
          onTimeEligible: { $sum: { $cond: [{ $and: ['$isDelivered', '$hasDeadline'] }, 1, 0] } },
          onTimeCount: {
            $sum: { $cond: [{ $and: ['$isDelivered', '$hasDeadline', '$wasOnTime'] }, 1, 0] },
          },
        },
      },
      { $sort: { ordersAssigned: -1 } },
    ]);

    return rows.map((r: any) => {
      const pct = (n: number) => (r.ordersAssigned > 0 ? Math.round((n / r.ordersAssigned) * 100) : 0);
      return {
        area: r._id ?? null,
        ordersAssigned: r.ordersAssigned,
        delivered: r.delivered,
        cancelled: r.cancelled,
        delayedCount: r.delayedCount,
        successfulDeliveryRate: pct(r.delivered),
        delayedRate: pct(r.delayedCount),
        avgCompletionMinutes: r.delivered > 0 ? Math.round(r.completionMinutesSum / r.delivered) : null,
        onTimeDeliveryRate:
          r.onTimeEligible > 0 ? Math.round((r.onTimeCount / r.onTimeEligible) * 100) : null,
      };
    });
  }
}
