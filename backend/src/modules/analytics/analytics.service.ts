import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Role } from '../../common/enums/role.enum';
import { WarehousesService } from '../warehouses/warehouses.service';
import { LedgerService } from '../ledger/ledger.service';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly warehousesService: WarehousesService,
    private readonly ledgerService: LedgerService,
  ) {}

  async getAdminDashboard(agencyId: string) {
    const agencyObjectId = new Types.ObjectId(agencyId);

    const [ordersByStatus, revenueAgg, consumerCount, agentCount, warehouses, udhar] = await Promise.all([
      this.orderModel.aggregate([
        { $match: { agency: agencyObjectId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      this.orderModel.aggregate([
        { $match: { agency: agencyObjectId } },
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
      this.warehousesService.listByAgency(agencyId),
      this.ledgerService.getOutstandingTotal(agencyId),
    ]);

    return {
      ordersByStatus: Object.fromEntries(ordersByStatus.map((row) => [row._id, row.count])),
      revenue: {
        totalCollected: revenueAgg[0]?.totalCollected ?? 0,
        totalOrdered: revenueAgg[0]?.totalOrdered ?? 0,
      },
      counts: { consumers: consumerCount, deliveryAgents: agentCount, warehouses: warehouses.length },
      warehouses,
      udhar,
    };
  }
}
