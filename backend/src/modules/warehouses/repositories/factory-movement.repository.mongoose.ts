import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { FactoryMovement, FactoryMovementDocument } from '../schemas/factory-movement.schema';
import {
  CreateFactoryMovementData,
  FactoryMovementRecord,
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
}
