import { Inject, Injectable } from '@nestjs/common';
import { TransactionContext, UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { cleanQuantities, negateQuantities } from '../../common/utils/quantity.util';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { BuyCylindersDto, GiveBackCylindersDto } from './dto/factory-trade.dto';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { FACTORY_STOCK_REPOSITORY, FactoryStockRepository } from './repositories/factory-stock.repository';
import { FactoryCost } from './schemas/factory-movement.schema';
import { FeedQuery } from '../../common/utils/feed.util';
import { WAREHOUSE_REPOSITORY, WarehouseRepository } from './repositories/warehouse.repository';
import {
  FACTORY_MOVEMENT_REPOSITORY,
  FactoryMovementRepository,
} from './repositories/factory-movement.repository';

type StockChange = {
  filled?: Record<string, number>;
  empty?: Record<string, number>;
  faulty?: Record<string, number>;
  /** The agency's cylinders at the factory, sent and not back yet. */
  factory?: Record<string, number>;
};

export type FactoryExchange =
  FactoryMovementType.FILLED_IN | FactoryMovementType.EMPTY_OUT | FactoryMovementType.FAULTY_OUT;

const EXCHANGE_LABEL: Record<FactoryExchange, string> = {
  [FactoryMovementType.FILLED_IN]: 'filled-in',
  [FactoryMovementType.EMPTY_OUT]: 'empty-out',
  [FactoryMovementType.FAULTY_OUT]: 'faulty-out',
};

/** Null when no money was entered. */
export function costOf(dto: {
  cylinderCost?: number;
  gasCost?: number;
  otherCost?: number;
}): FactoryCost | null {
  const cost = { cylinders: dto.cylinderCost ?? 0, gas: dto.gasCost ?? 0, other: dto.otherCost ?? 0 };
  return cost.cylinders + cost.gas + cost.other > 0 ? cost : null;
}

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
  cost?: FactoryCost | null;
  refund?: number | null;
  ctx?: TransactionContext;
}

@Injectable()
export class WarehousesService {
  constructor(
    @Inject(WAREHOUSE_REPOSITORY) private readonly warehouses: WarehouseRepository,
    @Inject(FACTORY_MOVEMENT_REPOSITORY) private readonly movements: FactoryMovementRepository,
    @Inject(FACTORY_STOCK_REPOSITORY) private readonly factoryStock: FactoryStockRepository,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  async create(agencyId: string, dto: CreateWarehouseDto, ctx?: TransactionContext) {
    const existingCount = await this.warehouses.countByAgency(agencyId);
    if (existingCount > 0) {
      const { limits, features } = await this.agenciesService.getResolvedConfiguration(agencyId);
      if (!features.multiWarehouse) {
        throw new ConflictAppException(
          'MULTI_WAREHOUSE_NOT_ON_PLAN',
          'Your current plan does not include multiple warehouses. Upgrade to add more.',
        );
      }
      // -1 is "Unlimited".
      if (limits.maxWarehouses !== -1 && existingCount >= (limits.maxWarehouses ?? 1)) {
        throw new ConflictAppException(
          'WAREHOUSE_LIMIT_REACHED',
          `Your plan allows up to ${limits.maxWarehouses} warehouse(s).`,
        );
      }
    }
    return this.warehouses.create(
      { agencyId, name: dto.name, address: dto.address, isDefault: existingCount === 0 || !!dto.isDefault },
      ctx,
    );
  }

  listByAgency(agencyId: string) {
    return this.warehouses.findAllByAgency(agencyId);
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const warehouse = await this.warehouses.findById(id);
    if (!warehouse) throw new NotFoundAppException('WAREHOUSE_NOT_FOUND', 'Warehouse not found.');
    assertSameAgency(warehouse.agency, agencyId, 'WAREHOUSE_NOT_IN_AGENCY');
    return warehouse;
  }

  getDefaultWarehouse(agencyId: string) {
    return this.warehouses.findDefaultOrFirst(agencyId);
  }

  /** delta may be negative (debit) or positive (credit); throws if it would go negative. */
  async adjustStock(warehouseId: string, agencyId: string, changes: StockChange, ctx?: TransactionContext) {
    const warehouse = await this.warehouses.findById(warehouseId, ctx);
    if (!warehouse) throw new NotFoundAppException('WAREHOUSE_NOT_FOUND', 'Warehouse not found.');
    assertSameAgency(warehouse.agency, agencyId, 'WAREHOUSE_NOT_IN_AGENCY');

    const filledStock = { ...warehouse.filledStock };
    const emptyStock = { ...warehouse.emptyStock };
    for (const [type, delta] of Object.entries(changes.filled ?? {})) {
      const next = (filledStock[type] ?? 0) + delta;
      if (next < 0) {
        throw new ConflictAppException(
          'INSUFFICIENT_STOCK',
          `Not enough filled stock for cylinder type ${type}.`,
        );
      }
      filledStock[type] = next;
    }
    for (const [type, delta] of Object.entries(changes.empty ?? {})) {
      const next = (emptyStock[type] ?? 0) + delta;
      if (next < 0) {
        throw new ConflictAppException(
          'INSUFFICIENT_STOCK',
          `Not enough empty stock for cylinder type ${type}.`,
        );
      }
      emptyStock[type] = next;
    }
    const faultyStock = { ...warehouse.faultyStock };
    for (const [type, delta] of Object.entries(changes.faulty ?? {})) {
      const next = (faultyStock[type] ?? 0) + delta;
      if (next < 0) {
        throw new ConflictAppException(
          'INSUFFICIENT_STOCK',
          `Not enough faulty stock for cylinder type ${type}.`,
        );
      }
      faultyStock[type] = next;
    }
    if (Object.keys(changes.factory ?? {}).length > 0) {
      const atFactory = await this.factoryStock.get(agencyId, ctx);
      for (const [type, delta] of Object.entries(changes.factory ?? {})) {
        const next = (atFactory[type] ?? 0) + delta;
        if (next < 0) {
          throw new ConflictAppException(
            'INSUFFICIENT_STOCK',
            `Not enough cylinders at the factory for cylinder type ${type}.`,
          );
        }
        atFactory[type] = next;
      }
      await this.factoryStock.set(agencyId, atFactory, ctx);
    }
    const updated = await this.warehouses.setStock(
      warehouseId,
      { filledStock, emptyStock, ...(changes.faulty ? { faultyStock } : {}) },
      ctx,
    );
    return updated!;
  }

  /** The single choke point every stock-mutating flow in the app should use — applies the
   * change AND writes the audit record in one call, so the two can never drift apart. */
  async recordMovement(params: RecordMovementParams) {
    const warehouse = await this.adjustStock(params.warehouseId, params.agencyId, params.changes, params.ctx);
    const movement = await this.movements.create(
      {
        agencyId: params.agencyId,
        warehouseId: params.warehouseId,
        type: params.type,
        filledChange: params.changes.filled ?? {},
        emptyChange: params.changes.empty ?? {},
        faultyChange: params.changes.faulty ?? {},
        factoryChange: params.changes.factory ?? {},
        cost: params.cost ?? null,
        refund: params.refund ?? null,
        recordedBy: params.recordedBy,
        relatedWarehouse: params.relatedWarehouse ?? null,
        relatedOrder: params.relatedOrder ?? null,
        relatedAgent: params.relatedAgent ?? null,
        note: params.note,
      },
      params.ctx,
    );
    return { warehouse, movement };
  }

  async transferStock(
    fromWarehouseId: string,
    toWarehouseId: string,
    agencyId: string,
    changes: StockChange,
    recordedBy: string,
    actor?: AuthenticatedUser,
    bypassApprovalGate = false,
  ) {
    if (actor) {
      await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY);
      if (actor.role === Role.MANAGER && !bypassApprovalGate) {
        const requiresApproval = await this.usersService.managerActionRequiresApproval(
          actor,
          ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
        );
        if (requiresApproval) {
          const pending = await this.usersService.enqueueManagerAction({
            agencyId,
            manager: actor,
            permission: ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
            targetType: 'warehouse',
            targetId: fromWarehouseId,
            summary: `Transfer stock from warehouse to warehouse`,
            payload: {
              warehouseActionType: 'transfer',
              fromWarehouseId,
              toWarehouseId,
              changes,
              recordedBy,
            },
          });
          return { pending: true as const, pendingActionId: pending._id };
        }
      }
    }
    // Together: a cylinder that left one warehouse always arrives in the other.
    await this.unitOfWork.runInTransaction(async (ctx) => {
      await this.recordMovement({
        agencyId,
        warehouseId: fromWarehouseId,
        type: FactoryMovementType.TRANSFER_OUT,
        changes: {
          filled: changes.filled && negateQuantities(changes.filled),
          empty: changes.empty && negateQuantities(changes.empty),
        },
        recordedBy,
        relatedWarehouse: toWarehouseId,
        ctx,
      });
      await this.recordMovement({
        agencyId,
        warehouseId: toWarehouseId,
        type: FactoryMovementType.TRANSFER_IN,
        changes,
        recordedBy,
        relatedWarehouse: fromWarehouseId,
        ctx,
      });
    });

    if (actor?.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId,
        actor,
        permission: ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
        targetType: 'warehouse',
        targetId: fromWarehouseId,
        summary: `Transferred stock from warehouse to warehouse`,
      });
    }
  }

  async recordFactoryMovement(params: {
    agencyId: string;
    warehouseId: string;
    type: FactoryExchange;
    quantities: Record<string, number>;
    recordedBy: string;
    actor?: AuthenticatedUser;
    bypassApprovalGate?: boolean;
    cost?: FactoryCost | null;
    note?: string;
  }) {
    const quantities = cleanQuantities(params.quantities);
    if (params.actor) {
      await this.usersService.assertManagerAllowed(
        params.actor,
        ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
      );
      if (params.actor.role === Role.MANAGER && !params.bypassApprovalGate) {
        const requiresApproval = await this.usersService.managerActionRequiresApproval(
          params.actor,
          ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
        );
        if (requiresApproval) {
          const pending = await this.usersService.enqueueManagerAction({
            agencyId: params.agencyId,
            manager: params.actor,
            permission: ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
            targetType: 'warehouse',
            targetId: params.warehouseId,
            summary: `Record ${EXCHANGE_LABEL[params.type]} factory movement`,
            payload: {
              warehouseActionType: 'factoryMovement',
              warehouseId: params.warehouseId,
              type: params.type,
              quantities,
              note: params.note,
              recordedBy: params.recordedBy,
            },
          });
          return { pending: true as const, pendingActionId: pending._id };
        }
      }
    }
    // FILLED_IN: the factory returns filled cylinders -> filled stock goes up.
    // EMPTY_OUT: the warehouse sends empties to the factory -> empty stock goes down.
    // These are recorded as two separate one-directional events (not a paired
    // exchange) since the quantities sent out and received back rarely match
    // exactly or happen at the same time in practice.
    const result = await this.unitOfWork.runInTransaction(async (ctx) =>
      this.recordMovement({
        agencyId: params.agencyId,
        warehouseId: params.warehouseId,
        type: params.type,
        changes: await this.exchangeChanges(params.agencyId, params.type, quantities, ctx),
        recordedBy: params.recordedBy,
        cost: params.cost,
        note: params.note,
        ctx,
      }),
    );
    if (params.actor?.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId: params.agencyId,
        actor: params.actor,
        permission: ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
        targetType: 'warehouse',
        targetId: params.warehouseId,
        summary: `Recorded ${EXCHANGE_LABEL[params.type]} factory movement`,
      });
    }
    return result;
  }

  private async exchangeChanges(
    agencyId: string,
    type: FactoryExchange,
    quantities: Record<string, number>,
    ctx: TransactionContext,
  ): Promise<StockChange> {
    if (type === FactoryMovementType.EMPTY_OUT) {
      return { empty: negateQuantities(quantities), factory: quantities };
    }
    if (type === FactoryMovementType.FAULTY_OUT) {
      return { faulty: negateQuantities(quantities), factory: quantities };
    }
    // More can come back than was sent from here: an agency that starts with
    // cylinders already at the factory, or never recorded sending them. Those
    // are accepted, and the agency simply has more from then on.
    const atFactory = await this.factoryStock.get(agencyId, ctx);
    const back = Object.entries(quantities)
      .map(([size, quantity]) => [size, -Math.min(quantity, atFactory[size] ?? 0)] as const)
      .filter(([, quantity]) => quantity !== 0);
    return { filled: quantities, factory: Object.fromEntries(back) };
  }

  /** New cylinders, for a one-time price. They can arrive filled or empty. */
  async buyCylinders(agencyId: string, warehouseId: string, ownerId: string, dto: BuyCylindersDto) {
    const quantities = cleanQuantities(dto.quantities);
    return this.unitOfWork.runInTransaction((ctx) =>
      this.recordMovement({
        agencyId,
        warehouseId,
        type: FactoryMovementType.PURCHASED,
        changes: dto.arriveAs === 'filled' ? { filled: quantities } : { empty: quantities },
        recordedBy: ownerId,
        cost: costOf(dto),
        note: dto.note?.trim() || undefined,
        ctx,
      }),
    );
  }

  /** Empties the agency doesn't need any more go back to the factory for good. */
  async giveBackCylinders(agencyId: string, warehouseId: string, ownerId: string, dto: GiveBackCylindersDto) {
    const quantities = cleanQuantities(dto.quantities);
    return this.unitOfWork.runInTransaction((ctx) =>
      this.recordMovement({
        agencyId,
        warehouseId,
        type: FactoryMovementType.GIVEN_BACK,
        changes: { empty: negateQuantities(quantities) },
        recordedBy: ownerId,
        refund: dto.refund || null,
        note: dto.note?.trim() || undefined,
        ctx,
      }),
    );
  }

  getAtFactory(agencyId: string) {
    return this.factoryStock.get(agencyId);
  }

  /** How many cylinders were bought and given back since the agency records it. */
  async getBoughtAndGivenBack(agencyId: string) {
    const [bought, givenBack] = await Promise.all([
      this.movements.sumStockChange(agencyId, FactoryMovementType.PURCHASED),
      this.movements.sumStockChange(agencyId, FactoryMovementType.GIVEN_BACK),
    ]);
    return { bought, givenBack };
  }

  listMovementFeed(agencyId: string, types: FactoryMovementType[], query: FeedQuery, warehouseId?: string) {
    return this.movements.listFeed(agencyId, types, query, warehouseId);
  }

  listFactoryPayments(agencyId: string, from: Date, before: Date) {
    return this.movements.listPayments(agencyId, from, before);
  }

  async manualAdjustment(params: {
    agencyId: string;
    warehouseId: string;
    changes: StockChange;
    note: string;
    recordedBy: string;
    actor?: AuthenticatedUser;
    bypassApprovalGate?: boolean;
  }) {
    if (params.actor) {
      await this.usersService.assertManagerAllowed(
        params.actor,
        ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
      );
      if (params.actor.role === Role.MANAGER && !params.bypassApprovalGate) {
        const requiresApproval = await this.usersService.managerActionRequiresApproval(
          params.actor,
          ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
        );
        if (requiresApproval) {
          const pending = await this.usersService.enqueueManagerAction({
            agencyId: params.agencyId,
            manager: params.actor,
            permission: ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
            targetType: 'warehouse',
            targetId: params.warehouseId,
            summary: `Manually adjust warehouse stock: ${params.note}`,
            payload: {
              warehouseActionType: 'manualAdjustment',
              warehouseId: params.warehouseId,
              changes: params.changes,
              note: params.note,
              recordedBy: params.recordedBy,
            },
          });
          return { pending: true as const, pendingActionId: pending._id };
        }
      }
    }
    const { actor: _actor, bypassApprovalGate: _bypass, ...movementParams } = params;
    const result = await this.unitOfWork.runInTransaction((ctx) =>
      this.recordMovement({ ...movementParams, type: FactoryMovementType.MANUAL_ADJUSTMENT, ctx }),
    );
    if (params.actor?.role === Role.MANAGER) {
      await this.usersService.recordManagerAudit({
        agencyId: params.agencyId,
        actor: params.actor,
        permission: ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
        targetType: 'warehouse',
        targetId: params.warehouseId,
        summary: `Manually adjusted warehouse stock: ${params.note}`,
      });
    }
    return result;
  }

  async getMovementHistory(
    agencyId: string,
    params: {
      warehouseId?: string;
      type?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 50, 200);
    const { data, total } = await this.movements.list(agencyId, params);
    return { data, total, page, limit };
  }

  /** Cylinder types at/below the agency's low-stock threshold, across all warehouses — for dashboard alerts. */
  async getLowStockSummary(agencyId: string) {
    const [warehouses, agency] = await Promise.all([
      this.warehouses.findAllByAgency(agencyId),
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
