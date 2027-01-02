import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { feedFilter, FeedQuery } from '../../../common/utils/feed.util';
import { InventoryAdjustment, InventoryAdjustmentDocument } from '../schemas/inventory-adjustment.schema';
import {
  CreateInventoryAdjustmentData,
  InventoryAdjustmentFilters,
  InventoryAdjustmentRecord,
  InventoryAdjustmentRepository,
  InventoryAdjustmentWithRefs,
} from './inventory-adjustment.repository';

@Injectable()
export class MongooseInventoryAdjustmentRepository implements InventoryAdjustmentRepository {
  constructor(
    @InjectModel(InventoryAdjustment.name) private readonly model: Model<InventoryAdjustmentDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(
    data: CreateInventoryAdjustmentData,
    ctx?: TransactionContext,
  ): Promise<InventoryAdjustmentRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.INVENTORY_ADJUSTMENT, data.agencyId);
    const [created] = await this.model.create(
      [
        {
          _id,
          agency: data.agencyId,
          targetType: data.targetType,
          target: data.targetId,
          warehouse: data.warehouseId,
          changes: data.changes,
          reason: data.reason,
          adjustWarehouse: data.adjustWarehouse,
          performedBy: data.performedBy,
        },
      ],
      { session: unwrapSession(ctx) },
    );
    return created.toObject();
  }

  async list(
    agencyId: string,
    filters: InventoryAdjustmentFilters,
  ): Promise<{ data: InventoryAdjustmentWithRefs[]; total: number }> {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (filters.targetId) filter.target = filters.targetId;
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('target', 'name')
        .populate('warehouse', 'name')
        .populate('performedBy', 'name')
        .lean() as unknown as Promise<InventoryAdjustmentWithRefs[]>,
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  listFeed(agencyId: string, query: FeedQuery): Promise<InventoryAdjustmentWithRefs[]> {
    return this.model
      .find({ $and: [{ agency: agencyId, adjustWarehouse: false }, feedFilter('createdAt', query)] })
      .sort({ createdAt: -1, _id: -1 })
      .limit(query.limit)
      .populate('target', 'name')
      .populate('performedBy', 'name')
      .lean() as unknown as Promise<InventoryAdjustmentWithRefs[]>;
  }
}
