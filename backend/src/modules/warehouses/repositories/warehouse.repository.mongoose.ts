import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { Warehouse, WarehouseDocument } from '../schemas/warehouse.schema';
import {
  CreateWarehouseData,
  StockUpdate,
  WarehouseRecord,
  WarehouseRepository,
} from './warehouse.repository';

@Injectable()
export class MongooseWarehouseRepository implements WarehouseRepository {
  constructor(
    @InjectModel(Warehouse.name) private readonly warehouseModel: Model<WarehouseDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  countByAgency(agencyId: string): Promise<number> {
    return this.warehouseModel.countDocuments({ agency: agencyId });
  }

  async create(data: CreateWarehouseData, ctx?: TransactionContext): Promise<WarehouseRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.WAREHOUSE, data.agencyId, session);
    const [warehouse] = await this.warehouseModel.create(
      [{ _id, agency: data.agencyId, name: data.name, address: data.address, isDefault: data.isDefault }],
      { session },
    );
    return warehouse.toObject();
  }

  findAllByAgency(agencyId: string): Promise<WarehouseRecord[]> {
    return this.warehouseModel.find({ agency: agencyId }).lean();
  }

  findById(id: string, ctx?: TransactionContext): Promise<WarehouseRecord | null> {
    return this.warehouseModel
      .findById(id)
      .session(unwrapSession(ctx) ?? null)
      .lean();
  }

  async findDefaultOrFirst(agencyId: string): Promise<WarehouseRecord | null> {
    const preferred = await this.warehouseModel.findOne({ agency: agencyId, isDefault: true }).lean();
    if (preferred) return preferred;
    return this.warehouseModel.findOne({ agency: agencyId }).sort({ createdAt: 1 }).lean();
  }

  setStock(id: string, data: StockUpdate, ctx?: TransactionContext): Promise<WarehouseRecord | null> {
    const set: Record<string, unknown> = {};
    if (data.filledStock) set.filledStock = data.filledStock;
    if (data.emptyStock) set.emptyStock = data.emptyStock;
    if (data.faultyStock) set.faultyStock = data.faultyStock;
    return this.warehouseModel
      .findByIdAndUpdate(id, { $set: set }, { new: true, session: unwrapSession(ctx) })
      .lean();
  }
}
