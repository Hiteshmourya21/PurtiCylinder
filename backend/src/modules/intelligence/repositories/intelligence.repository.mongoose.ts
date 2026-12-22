import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../../orders/schemas/order.schema';
import { OrderEvent, OrderEventDocument, OrderEventType } from '../../orders/schemas/order-event.schema';
import { LedgerEntry, LedgerEntryDocument } from '../../ledger/schemas/ledger-entry.schema';
import {
  InventoryAdjustment,
  InventoryAdjustmentDocument,
} from '../../inventory-adjustments/schemas/inventory-adjustment.schema';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import {
  AgentDeliveryPerformanceRow,
  AgentOrderStats,
  CustomerActivitySummary,
  CustomerOrderStats,
  CylinderDemandPoint,
  IntelligenceRepository,
  InventoryAdjustmentAnalytics,
  OrderStatusBreakdown,
  TrendPoint,
} from './intelligence.repository';

const DELIVERED_STATUSES = [OrderStatus.DELIVERED, OrderStatus.COMPLETED];

@Injectable()
export class MongooseIntelligenceRepository implements IntelligenceRepository {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(OrderEvent.name) private readonly orderEventModel: Model<OrderEventDocument>,
    @InjectModel(LedgerEntry.name) private readonly ledgerEntryModel: Model<LedgerEntryDocument>,
    @InjectModel(InventoryAdjustment.name)
    private readonly inventoryAdjustmentModel: Model<InventoryAdjustmentDocument>,
  ) {}

  async getCustomerOrderStats(
    agencyId: string,
    customerId: string,
    from: Date,
    to: Date,
  ): Promise<CustomerOrderStats> {
    const match = { agency: agencyId, consumer: customerId, createdAt: { $gte: from, $lte: to } };
    const [result] = await this.orderModel.aggregate([
      { $match: match },
      {
        $facet: {
          statusBreakdown: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          totals: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                totalBilled: { $sum: '$totalAmount' },
                totalCollected: { $sum: '$amountCollected' },
              },
            },
          ],
          cylinders: [
            { $project: { originQuantity: { $objectToArray: '$originQuantity' } } },
            { $unwind: '$originQuantity' },
            { $group: { _id: null, totalCylinders: { $sum: '$originQuantity.v' } } },
          ],
          dates: [{ $sort: { createdAt: 1 } }, { $project: { createdAt: 1 } }],
        },
      },
    ]);

    return {
      statusBreakdown: result?.statusBreakdown ?? [],
      totalOrders: result?.totals?.[0]?.totalOrders ?? 0,
      totalBilled: result?.totals?.[0]?.totalBilled ?? 0,
      totalCollected: result?.totals?.[0]?.totalCollected ?? 0,
      totalCylinders: result?.cylinders?.[0]?.totalCylinders ?? 0,
      orderDates: (result?.dates ?? []).map((d: { createdAt: Date }) => d.createdAt),
    };
  }

  async getCustomerTrend(agencyId: string, customerId: string, from: Date, to: Date): Promise<TrendPoint[]> {
    const rows = await this.orderModel.aggregate([
      { $match: { agency: agencyId, consumer: customerId, createdAt: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          orders: { $sum: 1 },
          amount: { $sum: '$amountCollected' },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    return rows;
  }

  async getCustomerCylinderDemand(
    agencyId: string,
    customerId: string,
    from: Date,
    to: Date,
  ): Promise<CylinderDemandPoint[]> {
    return this.orderModel.aggregate([
      { $match: { agency: agencyId, consumer: customerId, createdAt: { $gte: from, $lte: to } } },
      { $project: { originQuantity: { $objectToArray: '$originQuantity' } } },
      { $unwind: '$originQuantity' },
      { $group: { _id: '$originQuantity.k', quantity: { $sum: '$originQuantity.v' } } },
      { $sort: { quantity: -1 } },
    ]);
  }

  async getCustomerAllTimeOrderDates(agencyId: string, customerId: string): Promise<Date[]> {
    const rows: { createdAt: Date }[] = await this.orderModel.aggregate([
      { $match: { agency: agencyId, consumer: customerId } },
      { $sort: { createdAt: 1 } },
      { $project: { createdAt: 1 } },
    ]);
    return rows.map((r) => r.createdAt);
  }

  async getAgentOrderStats(
    agencyId: string,
    agentId: string,
    from: Date,
    to: Date,
  ): Promise<AgentOrderStats> {
    const match = { agency: agencyId, deliveryAgent: agentId, createdAt: { $gte: from, $lte: to } };
    const [result] = await this.orderModel.aggregate([
      { $match: match },
      {
        $facet: {
          statusBreakdown: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          ordersAssigned: [{ $count: 'count' }],
          delivered: [
            { $match: { status: { $in: DELIVERED_STATUSES } } },
            { $project: { originQuantity: { $objectToArray: '$originQuantity' }, amountCollected: 1 } },
            { $unwind: '$originQuantity' },
            {
              $group: {
                _id: null,
                cylindersDelivered: { $sum: '$originQuantity.v' },
                totalCollected: { $sum: '$amountCollected' },
              },
            },
          ],
        },
      },
    ]);

    return {
      statusBreakdown: result?.statusBreakdown ?? [],
      ordersAssigned: result?.ordersAssigned?.[0]?.count ?? 0,
      cylindersDelivered: result?.delivered?.[0]?.cylindersDelivered ?? 0,
      totalCollected: result?.delivered?.[0]?.totalCollected ?? 0,
    };
  }

  async getAgentTrend(agencyId: string, agentId: string, from: Date, to: Date): Promise<TrendPoint[]> {
    return this.orderModel.aggregate([
      {
        $match: {
          agency: agencyId,
          deliveryAgent: agentId,
          status: { $in: DELIVERED_STATUSES },
          createdAt: { $gte: from, $lte: to },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          orders: { $sum: 1 },
          amount: { $sum: '$amountCollected' },
        },
      },
      { $sort: { _id: 1 } },
    ]);
  }

  async getOrderStatusBreakdownInRange(
    agencyId: string,
    from: Date,
    to: Date,
  ): Promise<OrderStatusBreakdown[]> {
    return this.orderModel.aggregate([
      { $match: { agency: agencyId, createdAt: { $gte: from, $lte: to } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
  }

  // Agency-scale aggregate (matches the rest of the codebase's "no Redis,
  // single small-agency instance" assumption — see premiumModules.md); would
  // need pagination/indexing revisited if an agency's customer base grows
  // into the tens of thousands.
  async getCustomerActivity(agencyId: string): Promise<CustomerActivitySummary[]> {
    return this.orderModel.aggregate([
      { $match: { agency: agencyId } },
      {
        $group: {
          _id: '$consumer',
          firstOrderAt: { $min: '$createdAt' },
          lastOrderAt: { $max: '$createdAt' },
          orderCount: { $sum: 1 },
        },
      },
    ]);
  }

  async getLedgerNetChange(agencyId: string, from: Date, to: Date, customerId?: string): Promise<number> {
    const match: Record<string, unknown> = { agency: agencyId, createdAt: { $gte: from, $lte: to } };
    if (customerId) match.customer = customerId;
    const [result] = await this.ledgerEntryModel.aggregate([
      { $match: match },
      { $group: { _id: null, net: { $sum: '$amount' } } },
    ]);
    return result?.net ?? 0;
  }

  async getAgencyDeliveryPerformanceByAgent(
    agencyId: string,
    from: Date,
    to: Date,
  ): Promise<AgentDeliveryPerformanceRow[]> {
    const [rows, reassignRows] = await Promise.all([
      this.orderModel.aggregate([
        { $match: { agency: agencyId, deliveryAgent: { $ne: null }, createdAt: { $gte: from, $lte: to } } },
        {
          $group: {
            _id: '$deliveryAgent',
            ordersAssigned: { $sum: 1 },
            delivered: { $sum: { $cond: [{ $in: ['$status', DELIVERED_STATUSES] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', OrderStatus.CANCELLED] }, 1, 0] } },
            delayedCount: { $sum: { $cond: [{ $ne: ['$delayFlaggedAt', null] }, 1, 0] } },
          },
        },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'agent' } },
        { $unwind: '$agent' },
        {
          $project: {
            _id: 0,
            agentId: '$_id',
            name: '$agent.name',
            ordersAssigned: 1,
            delivered: 1,
            cancelled: 1,
            delayedCount: 1,
          },
        },
      ]),
      this.orderEventModel.aggregate([
        {
          $match: { agency: agencyId, type: OrderEventType.REASSIGNED, createdAt: { $gte: from, $lte: to } },
        },
        {
          $project: {
            agents: { $setUnion: [['$metadata.previousAgentId'], ['$metadata.newAgentId']] },
          },
        },
        { $unwind: '$agents' },
        { $match: { agents: { $ne: null } } },
        { $group: { _id: '$agents', reassignedCount: { $sum: 1 } } },
      ]),
    ]);

    const reassignMap = new Map<string, number>(
      reassignRows.map((r: { _id: string; reassignedCount: number }) => [r._id, r.reassignedCount]),
    );
    return rows.map((r: Omit<AgentDeliveryPerformanceRow, 'reassignedCount'>) => ({
      ...r,
      reassignedCount: reassignMap.get(r.agentId) ?? 0,
    }));
  }

  async getInventoryAdjustmentAnalytics(
    agencyId: string,
    from: Date,
    to: Date,
  ): Promise<InventoryAdjustmentAnalytics> {
    const match = { agency: agencyId, createdAt: { $gte: from, $lte: to } };
    const [result] = await this.inventoryAdjustmentModel.aggregate([
      { $match: match },
      {
        $facet: {
          total: [{ $count: 'count' }],
          byType: [
            { $unwind: '$changes' },
            { $group: { _id: '$changes.cylinderType', net: { $sum: '$changes.delta' } } },
          ],
          byTarget: [
            { $group: { _id: { target: '$target', targetType: '$targetType' }, count: { $sum: 1 } } },
            { $match: { count: { $gte: 3 } } },
          ],
        },
      },
    ]);

    const netDeltaByType: Record<string, number> = {};
    for (const row of result?.byType ?? []) netDeltaByType[row._id] = row.net;

    const frequentTargets = (result?.byTarget ?? []).map(
      (r: { _id: { target: string; targetType: 'agent' | 'customer' }; count: number }) => ({
        targetId: r._id.target,
        targetType: r._id.targetType,
        adjustmentCount: r.count,
      }),
    );

    return {
      totalAdjustments: result?.total?.[0]?.count ?? 0,
      netDeltaByType,
      frequentTargets,
    };
  }
}
