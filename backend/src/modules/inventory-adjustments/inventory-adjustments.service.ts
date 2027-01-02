import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { FeedQuery } from '../../common/utils/feed.util';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import {
  INVENTORY_ADJUSTMENT_REPOSITORY,
  InventoryAdjustmentRepository,
} from './repositories/inventory-adjustment.repository';
import { InventoryAdjustmentLine } from './schemas/inventory-adjustment.schema';

export interface AdjustInventoryParams {
  targetUserId: string;
  filledDelta?: Record<string, number>;
  emptyDelta?: Record<string, number>;
  reason: string;
  adjustWarehouse: boolean;
  warehouseId?: string;
  performedBy: string;
}

function negate(obj: Record<string, number> = {}): Record<string, number> {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, -v]));
}

// Delivery Pro — admin manual correction to a delivery agent's truck or a
// customer's home inventory. Reuses the existing inventory ownership model
// (User.filledInventory/emptyInventory, mutated only through
// UsersService.setInventory) and, when the admin opts in, the existing
// warehouse movement/audit choke point (WarehousesService.recordMovement)
// for the offsetting side — never a direct `$inc` from a controller. See
// §14-18 of the 2026-09-18 expansion brief.
@Injectable()
export class InventoryAdjustmentsService {
  constructor(
    @Inject(INVENTORY_ADJUSTMENT_REPOSITORY) private readonly adjustments: InventoryAdjustmentRepository,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
    private readonly warehousesService: WarehousesService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  private async assertDeliveryProEnabled(agencyId: string): Promise<void> {
    const enabled = await this.agenciesService.hasFeature(agencyId, 'deliveryPro');
    if (!enabled) {
      throw new ConflictAppException(
        'DELIVERY_PRO_NOT_ON_PLAN',
        'Delivery Pro is not enabled for your agency. Ask your admin to add the Delivery Pro add-on.',
      );
    }
  }

  async adjust(
    agencyId: string,
    params: AdjustInventoryParams,
    actor?: AuthenticatedUser,
    bypassApprovalGate = false,
  ) {
    await this.assertDeliveryProEnabled(agencyId);
    if (actor) {
      await this.usersService.assertManagerAllowed(actor, ManagerPermissionKey.ADJUST_TRUCK_INVENTORY);
      if (actor.role === Role.MANAGER && !bypassApprovalGate) {
        const requiresApproval = await this.usersService.managerActionRequiresApproval(
          actor,
          ManagerPermissionKey.ADJUST_TRUCK_INVENTORY,
        );
        if (requiresApproval) {
          const pending = await this.usersService.enqueueManagerAction({
            agencyId,
            manager: actor,
            permission: ManagerPermissionKey.ADJUST_TRUCK_INVENTORY,
            targetType: 'inventory-adjustment',
            targetId: params.targetUserId,
            summary: `Adjust truck inventory: ${params.reason}`,
            payload: { params },
          });
          return { pending: true as const, pendingActionId: pending._id };
        }
      }
    }

    const target = await this.usersService.findByIdScopedOrThrow(params.targetUserId, agencyId);
    if (target.role !== Role.DELIVERY_AGENT && target.role !== Role.CONSUMER) {
      throw new ConflictAppException(
        'INVALID_ADJUSTMENT_TARGET',
        'Inventory can only be adjusted for a delivery agent or a customer.',
      );
    }
    const targetType = target.role === Role.DELIVERY_AGENT ? 'agent' : 'customer';

    if (params.adjustWarehouse && !params.warehouseId) {
      throw new ConflictAppException(
        'WAREHOUSE_REQUIRED',
        'Select a warehouse to offset this adjustment against.',
      );
    }
    const warehouse = params.warehouseId
      ? await this.warehousesService.findByIdScopedOrThrow(params.warehouseId, agencyId)
      : null;

    return this.unitOfWork
      .runInTransaction(async (ctx) => {
        const newFilled = { ...target.filledInventory };
        const newEmpty = { ...target.emptyInventory };
        const lines: InventoryAdjustmentLine[] = [];

        for (const [cylinderType, delta] of Object.entries(params.filledDelta ?? {})) {
          if (delta === 0) continue;
          const quantityBefore = newFilled[cylinderType] ?? 0;
          const quantityAfter = quantityBefore + delta;
          if (quantityAfter < 0) {
            throw new ConflictAppException(
              'INSUFFICIENT_STOCK',
              `Not enough filled stock of ${cylinderType} to remove.`,
            );
          }
          newFilled[cylinderType] = quantityAfter;
          lines.push({ cylinderType, stockType: 'filled', quantityBefore, delta, quantityAfter });
        }

        for (const [cylinderType, delta] of Object.entries(params.emptyDelta ?? {})) {
          if (delta === 0) continue;
          const quantityBefore = newEmpty[cylinderType] ?? 0;
          const quantityAfter = quantityBefore + delta;
          if (quantityAfter < 0) {
            throw new ConflictAppException(
              'INSUFFICIENT_STOCK',
              `Not enough empty stock of ${cylinderType} to remove.`,
            );
          }
          newEmpty[cylinderType] = quantityAfter;
          lines.push({ cylinderType, stockType: 'empty', quantityBefore, delta, quantityAfter });
        }

        if (lines.length === 0) {
          throw new ConflictAppException('NO_CHANGES', 'At least one cylinder type must be adjusted.');
        }

        await this.usersService.setInventory(
          params.targetUserId,
          { filledInventory: newFilled, emptyInventory: newEmpty },
          ctx,
        );

        if (params.adjustWarehouse && warehouse) {
          // The warehouse moves opposite to the target — e.g. +2 to an
          // agent's truck is -2 from the warehouse it came from.
          await this.warehousesService.recordMovement({
            agencyId,
            warehouseId: warehouse._id,
            type: FactoryMovementType.MANUAL_ADJUSTMENT,
            changes: { filled: negate(params.filledDelta), empty: negate(params.emptyDelta) },
            recordedBy: params.performedBy,
            relatedAgent: targetType === 'agent' ? params.targetUserId : undefined,
            note: `Inventory adjustment (${targetType}): ${params.reason}`,
            ctx,
          });
        }

        return this.adjustments.create(
          {
            agencyId,
            targetType,
            targetId: params.targetUserId,
            warehouseId: params.adjustWarehouse ? warehouse!._id : null,
            changes: lines,
            reason: params.reason,
            adjustWarehouse: params.adjustWarehouse,
            performedBy: params.performedBy,
          },
          ctx,
        );
      })
      .then(async (result) => {
        if (actor?.role === Role.MANAGER) {
          await this.usersService.recordManagerAudit({
            agencyId,
            actor,
            permission: ManagerPermissionKey.ADJUST_TRUCK_INVENTORY,
            targetType: 'inventory-adjustment',
            targetId: params.targetUserId,
            summary: `Adjusted truck inventory: ${params.reason}`,
          });
        }
        return result;
      });
  }

  /** Corrections of a truck or a customer that no warehouse movement shows. */
  listFeed(agencyId: string, query: FeedQuery) {
    return this.adjustments.listFeed(agencyId, query);
  }

  async listForTarget(agencyId: string, targetUserId: string, opts: { page?: number; limit?: number } = {}) {
    await this.assertDeliveryProEnabled(agencyId);
    const page = opts.page ?? 1;
    const limit = Math.min(opts.limit ?? 50, 200);
    const { data, total } = await this.adjustments.list(agencyId, { targetId: targetUserId, page, limit });
    return { data, total, page, limit };
  }
}
