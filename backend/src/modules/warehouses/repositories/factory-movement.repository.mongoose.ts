import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { FactoryMovementType } from '../../../common/enums/ledger.enum';
import { feedFilter, FeedQuery } from '../../../common/utils/feed.util';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { FactoryMovement, FactoryMovementDocument } from '../schemas/factory-movement.schema';
import {
  CreateFactoryMovementData,
  FactoryMovementRecord,
  FactoryMovementWithNames,
  FactoryPayment,
  FactoryMovementRepository,
  MovementFilters,
} from './factory-movement.repository';

@Injectable()
export class MongooseFactoryMovementRepository implements FactoryMovementRepository {
  constructor(
    @InjectModel(FactoryMovement.name) private readonly model: Model<FactoryMovementDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateFactoryMovementData, ctx?: TransactionContext): Promise<FactoryMovementRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.FACTORY_MOVEMENT, data.agencyId, session);
    const [movement] = await this.model.create(
      [
        {
          _id,
          agency: data.agencyId,
          warehouse: data.warehouseId,
          type: data.type,
          filledChange: data.filledChange,
          emptyChange: data.emptyChange,
          faultyChange: data.faultyChange ?? {},
          factoryChange: data.factoryChange ?? {},
          cost: data.cost ?? null,
          refund: data.refund ?? null,
          recordedBy: data.recordedBy,
          relatedWarehouse: data.relatedWarehouse ?? null,
          relatedOrder: data.relatedOrder ?? null,
          relatedAgent: data.relatedAgent ?? null,
          note: data.note,
        },
      ],
      { session },
    );
    return movement.toObject();
  }

  async list(
    agencyId: string,
    filters: MovementFilters,
  ): Promise<{ data: FactoryMovementRecord[]; total: number }> {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (filters.warehouseId) filter.warehouse = filters.warehouseId;
    if (filters.type) filter.type = filters.type;
    const range = normalizeDateRange(filters.from, filters.to);
    if (range) filter.orderedAt = range;
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);

    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ orderedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('recordedBy', 'name')
        .populate('relatedAgent', 'name')
        .populate('warehouse', 'name')
        .populate('relatedWarehouse', 'name')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  listFeed(
    agencyId: string,
    types: FactoryMovementType[],
    query: FeedQuery,
    warehouseId?: string,
  ): Promise<FactoryMovementWithNames[]> {
    const conditions: Record<string, unknown>[] = [
      { agency: agencyId, type: { $in: types } },
      feedFilter('orderedAt', query),
    ];
    if (warehouseId)
      conditions.push({ $or: [{ warehouse: warehouseId }, { relatedWarehouse: warehouseId }] });
    return this.model
      .find({ $and: conditions })
      .sort({ orderedAt: -1, _id: -1 })
      .limit(query.limit)
      .populate('recordedBy', 'name')
      .populate('relatedAgent', 'name')
      .populate('warehouse', 'name')
      .populate('relatedWarehouse', 'name')
      .lean() as unknown as Promise<FactoryMovementWithNames[]>;
  }

  async listPayments(agencyId: string, from: Date, before: Date): Promise<FactoryPayment[]> {
    const rows = (await this.model
      .find({
        agency: agencyId,
        orderedAt: { $gte: from, $lt: before },
        $or: [{ cost: { $ne: null } }, { refund: { $gt: 0 } }],
      })
      .sort({ orderedAt: -1 })
      .lean()) as FactoryMovementRecord[];
    return rows.map(({ _id, orderedAt, type, cost, refund, note }) => ({
      _id,
      at: orderedAt as Date,
      type,
      paid: cost ? cost.cylinders + cost.gas + cost.other : 0,
      refund: refund ?? 0,
      note,
    }));
  }

  async sumStockChange(agencyId: string, type: FactoryMovementType): Promise<Record<string, number>> {
    const rows = await this.model.aggregate<{ _id: string; quantity: number }>([
      { $match: { agency: agencyId, type } },
      {
        $project: {
          change: {
            $concatArrays: [
              { $objectToArray: { $ifNull: ['$filledChange', {}] } },
              { $objectToArray: { $ifNull: ['$emptyChange', {}] } },
            ],
          },
        },
      },
      { $unwind: '$change' },
      { $group: { _id: '$change.k', quantity: { $sum: '$change.v' } } },
    ]);
    return Object.fromEntries(rows.map((row) => [row._id, Math.abs(row.quantity)]));
  }
}
