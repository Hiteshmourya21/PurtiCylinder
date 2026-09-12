import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { Warehouse, WarehouseDocument } from './schemas/warehouse.schema';
import { FactoryMovement, FactoryMovementDocument } from './schemas/factory-movement.schema';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';

@Injectable()
export class WarehousesService {
  constructor(
    @InjectModel(Warehouse.name) private readonly warehouseModel: Model<WarehouseDocument>,
    @InjectModel(FactoryMovement.name) private readonly factoryMovementModel: Model<FactoryMovementDocument>,
    private readonly agenciesService: AgenciesService,
  ) {}

  async create(agencyId: string, dto: CreateWarehouseDto, session?: ClientSession) {
    const existingCount = await this.warehouseModel.countDocuments({ agency: agencyId });
    if (existingCount > 0) {
      const { limits, features } = await this.agenciesService.getResolvedConfiguration(agencyId);
      if (!features.multiWarehouse) {
        throw new ConflictAppException(
          'MULTI_WAREHOUSE_NOT_ON_PLAN',
          'Your current plan does not include multiple warehouses. Upgrade to add more.',
        );
      }
      if (existingCount >= (limits.maxWarehouses ?? 1)) {
        throw new ConflictAppException(
          'WAREHOUSE_LIMIT_REACHED',
          `Your plan allows up to ${limits.maxWarehouses} warehouse(s).`,
        );
      }
    }
    const [warehouse] = await this.warehouseModel.create(
      [
        {
          agency: agencyId,
          name: dto.name,
          address: dto.address,
          isDefault: existingCount === 0 || !!dto.isDefault,
        },
      ],
      { session },
    );
    return warehouse;
  }

  listByAgency(agencyId: string) {
    return this.warehouseModel.find({ agency: agencyId }).lean();
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const warehouse = await this.warehouseModel.findById(id);
    if (!warehouse) throw new NotFoundAppException('WAREHOUSE_NOT_FOUND', 'Warehouse not found.');
    assertSameAgency(warehouse.agency, agencyId, 'WAREHOUSE_NOT_IN_AGENCY');
    return warehouse;
  }

  async getDefaultWarehouse(agencyId: string) {
    const warehouse = await this.warehouseModel.findOne({ agency: agencyId, isDefault: true });
    if (warehouse) return warehouse;
    return this.warehouseModel.findOne({ agency: agencyId }).sort({ createdAt: 1 });
  }

  /** delta may be negative (debit) or positive (credit); throws if it would go negative. */
  async adjustStock(
    warehouseId: Types.ObjectId | string,
    agencyId: string,
    changes: { filled?: Record<string, number>; empty?: Record<string, number> },
    session?: ClientSession,
  ) {
    const warehouse = await this.warehouseModel.findById(warehouseId).session(session ?? null);
    if (!warehouse) throw new NotFoundAppException('WAREHOUSE_NOT_FOUND', 'Warehouse not found.');
    assertSameAgency(warehouse.agency, agencyId, 'WAREHOUSE_NOT_IN_AGENCY');

    for (const [type, delta] of Object.entries(changes.filled ?? {})) {
      const next = (warehouse.filledStock[type] ?? 0) + delta;
      if (next < 0) {
        throw new ConflictAppException(
          'INSUFFICIENT_STOCK',
          `Not enough filled stock for cylinder type ${type}.`,
        );
      }
      warehouse.filledStock[type] = next;
    }
    for (const [type, delta] of Object.entries(changes.empty ?? {})) {
      const next = (warehouse.emptyStock[type] ?? 0) + delta;
      if (next < 0) {
        throw new ConflictAppException(
          'INSUFFICIENT_STOCK',
          `Not enough empty stock for cylinder type ${type}.`,
        );
      }
      warehouse.emptyStock[type] = next;
    }
    // Plain-Object (Mixed) fields don't get automatic change-tracking on
    // in-place mutation the way Mongoose Maps or typed sub-schemas do.
    warehouse.markModified('filledStock');
    warehouse.markModified('emptyStock');
    await warehouse.save({ session });
    return warehouse;
  }

  async transferStock(
    fromWarehouseId: string,
    toWarehouseId: string,
    agencyId: string,
    changes: { filled?: Record<string, number>; empty?: Record<string, number> },
  ) {
    const negate = (obj?: Record<string, number>) =>
      obj ? Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, -v])) : undefined;

    await this.adjustStock(fromWarehouseId, agencyId, {
      filled: negate(changes.filled),
      empty: negate(changes.empty),
    });
    await this.adjustStock(toWarehouseId, agencyId, changes);
  }

  async recordFactoryMovement(params: {
    agencyId: string;
    warehouseId: string;
    type: FactoryMovementType;
    quantities: Record<string, number>;
    recordedBy: string;
  }) {
    // FILLED_IN: the factory returns filled cylinders -> filled stock goes up.
    // EMPTY_OUT: the warehouse sends empties to the factory -> empty stock goes down.
    // These are recorded as two separate one-directional events (not a paired
    // exchange) since the quantities sent out and received back rarely match
    // exactly or happen at the same time in practice.
    const negated = Object.fromEntries(Object.entries(params.quantities).map(([k, v]) => [k, -v]));
    await this.adjustStock(params.warehouseId, params.agencyId, {
      filled: params.type === FactoryMovementType.FILLED_IN ? params.quantities : undefined,
      empty: params.type === FactoryMovementType.EMPTY_OUT ? negated : undefined,
    });
    return this.factoryMovementModel.create({
      agency: params.agencyId,
      warehouse: params.warehouseId,
      type: params.type,
      quantities: params.quantities,
      recordedBy: params.recordedBy,
    });
  }

  getMovementHistory(agencyId: string, warehouseId?: string) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (warehouseId) filter.warehouse = warehouseId;
    return this.factoryMovementModel.find(filter).sort({ orderedAt: -1 }).limit(100).lean();
  }
}
