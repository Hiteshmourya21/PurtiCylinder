import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { normalizeDateRange } from '../../common/utils/date-range.util';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../common/identifiers/id-format.util';
import { AgenciesService } from '../agencies/agencies.service';
import { Warehouse, WarehouseDocument } from './schemas/warehouse.schema';
import { FactoryMovement, FactoryMovementDocument } from './schemas/factory-movement.schema';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';

type StockChange = { filled?: Record<string, number>; empty?: Record<string, number> };

interface RecordMovementParams {
  agencyId: string;
  warehouseId: string;
  type: FactoryMovementType;
  changes: StockChange;
  recordedBy: string;
  relatedWarehouse?: string;
  relatedOrder?: string;
  relatedAgent?: string;
  note?: string;
  session?: ClientSession;
}

@Injectable()
export class WarehousesService {
  constructor(
    @InjectModel(Warehouse.name) private readonly warehouseModel: Model<WarehouseDocument>,
    @InjectModel(FactoryMovement.name) private readonly factoryMovementModel: Model<FactoryMovementDocument>,
    private readonly agenciesService: AgenciesService,
    private readonly idGenerator: IdGeneratorService,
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
    const _id = await this.idGenerator.generateId(ENTITY_CODES.WAREHOUSE, agencyId, session);
    const [warehouse] = await this.warehouseModel.create(
      [
        {
          _id,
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
    warehouseId: string,
    agencyId: string,
    changes: StockChange,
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

  /** The single choke point every stock-mutating flow in the app should use — applies the
   * change AND writes the audit record in one call, so the two can never drift apart. */
  async recordMovement(params: RecordMovementParams) {
    const warehouse = await this.adjustStock(params.warehouseId, params.agencyId, params.changes, params.session);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.FACTORY_MOVEMENT, params.agencyId, params.session);
    const [movement] = await this.factoryMovementModel.create(
      [
        {
          _id,
          agency: params.agencyId,
          warehouse: params.warehouseId,
          type: params.type,
          filledChange: params.changes.filled ?? {},
          emptyChange: params.changes.empty ?? {},
          recordedBy: params.recordedBy,
          relatedWarehouse: params.relatedWarehouse ?? null,
          relatedOrder: params.relatedOrder ?? null,
          relatedAgent: params.relatedAgent ?? null,
          note: params.note,
        },
      ],
      { session: params.session },
    );
    return { warehouse, movement };
  }

  async transferStock(
    fromWarehouseId: string,
    toWarehouseId: string,
    agencyId: string,
    changes: StockChange,
    recordedBy: string,
  ) {
    const negate = (obj?: Record<string, number>) =>
      obj ? Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, -v])) : undefined;

    await this.recordMovement({
      agencyId,
      warehouseId: fromWarehouseId,
      type: FactoryMovementType.TRANSFER_OUT,
      changes: { filled: negate(changes.filled), empty: negate(changes.empty) },
      recordedBy,
      relatedWarehouse: toWarehouseId,
    });
    await this.recordMovement({
      agencyId,
      warehouseId: toWarehouseId,
      type: FactoryMovementType.TRANSFER_IN,
      changes,
      recordedBy,
      relatedWarehouse: fromWarehouseId,
    });
  }

  recordFactoryMovement(params: {
    agencyId: string;
    warehouseId: string;
    type: FactoryMovementType.FILLED_IN | FactoryMovementType.EMPTY_OUT;
    quantities: Record<string, number>;
    recordedBy: string;
  }) {
    // FILLED_IN: the factory returns filled cylinders -> filled stock goes up.
    // EMPTY_OUT: the warehouse sends empties to the factory -> empty stock goes down.
    // These are recorded as two separate one-directional events (not a paired
    // exchange) since the quantities sent out and received back rarely match
    // exactly or happen at the same time in practice.
    const negated = Object.fromEntries(Object.entries(params.quantities).map(([k, v]) => [k, -v]));
    return this.recordMovement({
      agencyId: params.agencyId,
      warehouseId: params.warehouseId,
      type: params.type,
      changes: {
        filled: params.type === FactoryMovementType.FILLED_IN ? params.quantities : undefined,
        empty: params.type === FactoryMovementType.EMPTY_OUT ? negated : undefined,
      },
      recordedBy: params.recordedBy,
    });
  }

  async manualAdjustment(params: {
    agencyId: string;
    warehouseId: string;
    changes: StockChange;
    note: string;
    recordedBy: string;
  }) {
    return this.recordMovement({ ...params, type: FactoryMovementType.MANUAL_ADJUSTMENT });
  }

  async getMovementHistory(
    agencyId: string,
    params: { warehouseId?: string; type?: string; from?: string; to?: string; page?: number; limit?: number } = {},
  ) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (params.warehouseId) filter.warehouse = params.warehouseId;
    if (params.type) filter.type = params.type;
    const range = normalizeDateRange(params.from, params.to);
    if (range) filter.orderedAt = range;
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 50, 200);

    const [data, total] = await Promise.all([
      this.factoryMovementModel
        .find(filter)
        .sort({ orderedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('recordedBy', 'name')
        .populate('relatedAgent', 'name')
        .populate('warehouse', 'name')
        .populate('relatedWarehouse', 'name')
        .lean(),
      this.factoryMovementModel.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  /** Cylinder types at/below the agency's low-stock threshold, across all warehouses — for dashboard alerts. */
  async getLowStockSummary(agencyId: string) {
    const [warehouses, agency] = await Promise.all([
      this.warehouseModel.find({ agency: agencyId }).lean(),
      this.agenciesService.findByIdOrThrow(agencyId),
    ]);
    const threshold = agency.config?.lowStockThreshold ?? 10;
    const totals: Record<string, number> = {};
    for (const warehouse of warehouses) {
      for (const [type, qty] of Object.entries(warehouse.filledStock ?? {})) {
        totals[type] = (totals[type] ?? 0) + qty;
      }
    }
    return Object.entries(totals)
      .filter(([, qty]) => qty <= threshold)
      .map(([cylinderType, filledStock]) => ({ cylinderType, filledStock, threshold }));
  }
}
