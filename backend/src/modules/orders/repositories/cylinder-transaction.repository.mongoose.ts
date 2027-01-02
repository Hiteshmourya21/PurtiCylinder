import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { feedFilter, FeedQuery } from '../../../common/utils/feed.util';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { CylinderMovementType } from '../../../common/enums/ledger.enum';
import { CylinderTransaction, CylinderTransactionDocument } from '../schemas/cylinder-transaction.schema';
import {
  CreateCylinderTransactionData,
  CylinderTransactionRecord,
  CylinderTransactionRepository,
  CylinderTransactionWithNames,
} from './cylinder-transaction.repository';

const HAS_CYLINDERS = {
  $gt: [{ $sum: { $map: { input: { $objectToArray: '$cylinders' }, in: '$$this.v' } } }, 0],
};

@Injectable()
export class MongooseCylinderTransactionRepository implements CylinderTransactionRepository {
  constructor(
    @InjectModel(CylinderTransaction.name) private readonly model: Model<CylinderTransactionDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(
    data: CreateCylinderTransactionData,
    ctx?: TransactionContext,
  ): Promise<CylinderTransactionRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.CYLINDER_TRANSACTION, data.agencyId, session);
    const [txn] = await this.model.create(
      [
        {
          _id,
          agency: data.agencyId,
          order: data.orderId ?? null,
          type: data.type,
          from: data.from,
          to: data.to,
          cylinders: data.cylinders,
          approvedBy: data.approvedBy ?? null,
        },
      ],
      { session },
    );
    return txn.toObject();
  }

  async getAgentStats(
    agencyId: string,
    agentId: string,
    dateRange?: { from?: string; to?: string },
  ): Promise<{ delivered: CylinderTransactionRecord[]; collected: CylinderTransactionRecord[] }> {
    const baseFilter: Record<string, unknown> = { agency: agencyId };
    const range = normalizeDateRange(dateRange?.from, dateRange?.to);
    if (range) baseFilter.createdAt = range;

    const [delivered, collected] = await Promise.all([
      this.model.find({ ...baseFilter, from: agentId, type: CylinderMovementType.DROP }).lean(),
      this.model.find({ ...baseFilter, to: agentId, type: CylinderMovementType.PICKUP }).lean(),
    ]);
    return { delivered, collected };
  }

  listFeed(agencyId: string, query: FeedQuery): Promise<CylinderTransactionWithNames[]> {
    return this.model
      .find({ $and: [{ agency: agencyId }, feedFilter('createdAt', query), { $expr: HAS_CYLINDERS }] })
      .sort({ createdAt: -1, _id: -1 })
      .limit(query.limit)
      .populate('from', 'name')
      .populate('to', 'name')
      .populate('approvedBy', 'name')
      .lean() as unknown as Promise<CylinderTransactionWithNames[]>;
  }

  async sumDelivered(
    agencyId: string,
    from: Date,
    before: Date,
  ): Promise<{ orders: number; cylinders: number }> {
    const [row] = await this.model.aggregate<{ orders: number; cylinders: number }>([
      {
        $match: { agency: agencyId, type: CylinderMovementType.DROP, createdAt: { $gte: from, $lt: before } },
      },
      {
        $project: {
          order: { $ifNull: ['$order', '$_id'] },
          count: { $sum: { $map: { input: { $objectToArray: '$cylinders' }, in: '$$this.v' } } },
        },
      },
      // A visit that only collected empties or money is written as a drop of 0.
      { $match: { count: { $gt: 0 } } },
      { $group: { _id: '$order', cylinders: { $sum: '$count' } } },
      { $group: { _id: null, orders: { $sum: 1 }, cylinders: { $sum: '$cylinders' } } },
    ]);
    return { orders: row?.orders ?? 0, cylinders: row?.cylinders ?? 0 };
  }

  async listDeliveryDates(agencyId: string, since: Date): Promise<{ customerId: string; dates: Date[] }[]> {
    const rows = await this.model.aggregate<{ _id: string; dates: Date[] }>([
      { $match: { agency: agencyId, type: CylinderMovementType.DROP, createdAt: { $gte: since } } },
      // A visit that only collected empties or money is written as a drop of 0.
      {
        $match: {
          $expr: HAS_CYLINDERS,
        },
      },
      // One order delivered over several visits is one refill.
      {
        $group: {
          _id: { customer: '$to', order: { $ifNull: ['$order', '$_id'] } },
          at: { $max: '$createdAt' },
        },
      },
      { $sort: { at: -1 } },
      { $group: { _id: '$_id.customer', dates: { $push: '$at' } } },
      { $project: { dates: { $slice: ['$dates', 15] } } },
    ]);
    return rows.map((row) => ({ customerId: row._id, dates: row.dates }));
  }
}
