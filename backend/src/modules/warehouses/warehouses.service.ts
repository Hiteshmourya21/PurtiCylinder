import { Inject, Injectable } from '@nestjs/common';
import { TransactionContext } from '../../common/persistence/transaction.interface';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { WAREHOUSE_REPOSITORY, WarehouseRepository } from './repositories/warehouse.repository';
import {
  FACTORY_MOVEMENT_REPOSITORY,
  FactoryMovementRepository,
} from './repositories/factory-movement.repository';

type StockChange = {
  filled?: Record<string, number>;
  empty?: Record<string, number>;
  faulty?: Record<string, number>;
};

export type FactoryExchange =
  FactoryMovementType.FILLED_IN | FactoryMovementType.EMPTY_OUT | FactoryMovementType.FAULTY_OUT;

const EXCHANGE_LABEL: Record<FactoryExchange, string> = {
  [FactoryMovementType.FILLED_IN]: 'filled-in',
  [FactoryMovementType.EMPTY_OUT]: 'empty-out',
  [FactoryMovementType.FAULTY_OUT]: 'faulty-out',
};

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
  ctx?: TransactionContext;
}

@Injectable()
export class WarehousesService {
  constructor(
    @Inject(WAREHOUSE_REPOSITORY) private readonly warehouses: WarehouseRepository,
    @Inject(FACTORY_MOVEMENT_REPOSITORY) private readonly movements: FactoryMovementRepository,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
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
            summary: `Record ${EXCHANGE_LABEL[params.type]} factory movement`,
            payload: {
              warehouseActionType: 'factoryMovement',
              warehouseId: params.warehouseId,
              type: params.type,
              quantities: params.quantities,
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
    const negated = Object.fromEntries(Object.entries(params.quantities).map(([k, v]) => [k, -v]));
    const result = await this.recordMovement({
      agencyId: params.agencyId,
      warehouseId: params.warehouseId,
      type: params.type,
      changes: {
        filled: params.type === FactoryMovementType.FILLED_IN ? params.quantities : undefined,
        empty: params.type === FactoryMovementType.EMPTY_OUT ? negated : undefined,
        faulty: params.type === FactoryMovementType.FAULTY_OUT ? negated : undefined,
      },
      recordedBy: params.recordedBy,
    });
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
    const result = await this.recordMovement({
      ...movementParams,
      type: FactoryMovementType.MANUAL_ADJUSTMENT,
    });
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
