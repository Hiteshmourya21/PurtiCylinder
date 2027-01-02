import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { PendingManagerActionsService } from '../manager-actions/pending-manager-actions.service';
import { AuditLogService } from '../manager-actions/audit-log.service';
import { UsersService } from '../users/users.service';
import { OrdersService } from '../orders/orders.service';
import { FactoryExchange, WarehousesService } from '../warehouses/warehouses.service';
import { InventoryAdjustmentsService } from '../inventory-adjustments/inventory-adjustments.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { requestRef } from '../notifications/request-ref';
import { PendingManagerActionRecord } from '../manager-actions/repositories/pending-manager-action.repository';

/**
 * The "replay on approve" half of the 2-step-verification workflow — kept
 * in its own module specifically so ManagerActionsModule (which every
 * gated service already depends on, to enqueue) never has to depend back on
 * Orders/Warehouses/InventoryAdjustments/Users, which would be a circular
 * module graph. This module is the only thing that depends on all of them
 * at once.
 *
 * Replay always re-runs the ORIGINAL service method with the ORIGINAL
 * manager as `actor` (reconstructed from the stored request) and
 * `bypassApprovalGate: true` — never with the deciding admin as actor. That
 * preserves accurate attribution everywhere an event/movement/adjustment
 * records "who did this" (the manager, not the admin who signed off), and
 * it re-runs `assertManagerAllowed` for real — if the manager's permission
 * was revoked between request and approval, approval fails loudly instead
 * of silently succeeding.
 */
@Injectable()
export class ManagerApprovalsService implements OnModuleInit {
  private readonly logger = new Logger(ManagerApprovalsService.name);

  constructor(
    private readonly pendingActions: PendingManagerActionsService,
    private readonly auditLog: AuditLogService,
    private readonly usersService: UsersService,
    private readonly ordersService: OrdersService,
    private readonly warehousesService: WarehousesService,
    private readonly inventoryAdjustmentsService: InventoryAdjustmentsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  onModuleInit(): void {
    this.pendingActions.onRequested((action) => void this.tellAdmins(action));
  }

  /** Never throws: the request is already saved, and Today shows it either way. */
  private async tellAdmins(action: PendingManagerActionRecord): Promise<void> {
    try {
      const admins = await this.usersService.listByAgency(action.agency, Role.ADMIN);
      await this.notificationsService.createMany(
        admins
          .filter((admin) => admin.isActive)
          .map((admin) => ({
            agencyId: action.agency,
            recipientId: admin._id,
            type: NotificationType.MANAGER_APPROVAL_REQUESTED,
            title: 'A manager needs your approval',
            message: `${action.managerName}: ${action.summary}`,
            requestRef: requestRef('manager_action', action._id),
          })),
      );
    } catch (error) {
      this.logger.warn(`Could not announce request ${action._id}: ${(error as Error).message}`);
    }
  }

  async listPending(agencyId: string, page?: number, limit?: number) {
    return this.pendingActions.listForAgency(agencyId, { status: 'pending', page, limit });
  }

  async listMine(agencyId: string, managerId: string, page?: number, limit?: number) {
    return this.pendingActions.listForAgency(agencyId, { managerId, page, limit });
  }

  async listAuditLog(agencyId: string, managerId?: string, page?: number, limit?: number) {
    return this.auditLog.listForAgency(agencyId, { managerId, page, limit });
  }

  private async reconstructManagerActor(agencyId: string, managerId: string): Promise<AuthenticatedUser> {
    const manager = await this.usersService.findByIdOrThrow(managerId);
    return { userId: manager._id, role: Role.MANAGER, agencyId, email: manager.email };
  }

  private async replay(action: PendingManagerActionRecord, managerActor: AuthenticatedUser) {
    const agencyId = action.agency;
    const payload = action.payload as Record<string, any>;

    switch (action.permission) {
      case ManagerPermissionKey.CREATE_ORDER:
        return this.ordersService.placeOrder(agencyId, payload.consumerId, payload.dto, managerActor, true);

      case ManagerPermissionKey.ASSIGN_ORDER:
      case ManagerPermissionKey.REASSIGN_ORDER:
        return this.ordersService.assignDeliveryAgent(
          agencyId,
          payload.orderId,
          payload.deliveryAgentId,
          payload.priorityProvided ? payload.priority : undefined,
          payload.expectedDeliveryByProvided ? new Date(payload.expectedDeliveryBy) : undefined,
          payload.reason ?? undefined,
          managerActor,
          true,
        );

      case ManagerPermissionKey.CONFIRM_PICKUP:
        return this.ordersService.confirmPickup(
          agencyId,
          payload.orderId,
          managerActor,
          payload.confirmedQuantity ?? undefined,
          true,
        );

      case ManagerPermissionKey.COMPLETE_DELIVERY:
        if (payload.completePartial) {
          return this.ordersService.completePartial(
            agencyId,
            payload.orderId,
            managerActor,
            payload.completePartial,
            true,
          );
        }
        return this.ordersService.verifyAdmin(
          agencyId,
          payload.orderId,
          payload.adminUserId,
          managerActor,
          true,
          payload.settlement ?? undefined,
        );

      case ManagerPermissionKey.CANCEL_ORDER:
        return this.ordersService.cancel(
          agencyId,
          payload.orderId,
          payload.actorId,
          managerActor,
          true,
          payload.reason ?? undefined,
          payload.returnToWarehouse,
        );

      case ManagerPermissionKey.APPROVE_EXTRA_LOAD:
        return this.ordersService.decideExtraLoad(
          agencyId,
          payload.orderId,
          managerActor,
          { approve: payload.approve, quantity: payload.quantity ?? undefined },
          true,
        );

      case ManagerPermissionKey.CONFIRM_DELIVERY_SLOT:
        return this.ordersService.confirmSlot(
          agencyId,
          payload.orderId,
          managerActor,
          payload.windowStart ?? undefined,
          payload.windowEnd ?? undefined,
          true,
        );

      case ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY:
        if (payload.warehouseActionType === 'transfer') {
          return this.warehousesService.transferStock(
            payload.fromWarehouseId,
            payload.toWarehouseId,
            agencyId,
            payload.changes,
            payload.recordedBy,
            managerActor,
            true,
          );
        }
        if (payload.warehouseActionType === 'factoryMovement') {
          return this.warehousesService.recordFactoryMovement({
            agencyId,
            warehouseId: payload.warehouseId,
            type: payload.type as FactoryExchange,
            quantities: payload.quantities,
            note: payload.note,
            recordedBy: payload.recordedBy,
            actor: managerActor,
            bypassApprovalGate: true,
          });
        }
        return this.warehousesService.manualAdjustment({
          agencyId,
          warehouseId: payload.warehouseId,
          changes: payload.changes,
          note: payload.note,
          recordedBy: payload.recordedBy,
          actor: managerActor,
          bypassApprovalGate: true,
        });

      case ManagerPermissionKey.ADJUST_TRUCK_INVENTORY:
        return this.inventoryAdjustmentsService.adjust(agencyId, payload.params, managerActor, true);

      case ManagerPermissionKey.EDIT_PROFILE:
      case ManagerPermissionKey.UPDATE_CUSTOMER_LOCATION:
        return this.usersService.update(payload.id, agencyId, payload.dto, managerActor, true);

      default:
        // VIEW_DELIVERY_OTP/SET_PRIORITY/SET_EXPECTED_DELIVERY never reach
        // the queue on their own — see the "deliberate scope cuts" note in
        // the increment-2 writeup.
        throw new ConflictAppException(
          'MANAGER_ACTION_NOT_REPLAYABLE',
          `"${action.permission}" cannot be replayed on its own.`,
        );
    }
  }

  async approve(agencyId: string, id: string, admin: AuthenticatedUser) {
    const action = await this.pendingActions.findByIdScopedOrThrow(id, agencyId);
    if (action.status !== 'pending') {
      throw new ConflictAppException('MANAGER_ACTION_ALREADY_DECIDED', 'This request was already decided.');
    }
    const managerActor = await this.reconstructManagerActor(agencyId, action.manager);
    const adminRecord = await this.usersService.findByIdOrThrow(admin.userId as string);
    // Before the replay: a second approval at the same moment must not do it twice.
    if (!(await this.pendingActions.markDecided(id, 'approved', admin.userId as string, adminRecord.name))) {
      throw new ConflictAppException('MANAGER_ACTION_ALREADY_DECIDED', 'This request was already decided.');
    }
    const result = await this.replay(action, managerActor).catch(async (error) => {
      await this.pendingActions.reopen(id);
      throw error;
    });
    await this.auditLog.record({
      agencyId,
      managerId: action.manager,
      managerName: action.managerName,
      permission: action.permission,
      targetType: action.targetType,
      targetId: action.targetId,
      summary: action.summary,
      status: 'approved',
      decidedBy: admin.userId as string,
      decidedByName: adminRecord.name,
      relatedPendingActionId: action._id,
    });
    await this.notificationsService.create({
      agencyId,
      recipientId: action.manager,
      type: NotificationType.MANAGER_ACTION_DECIDED,
      title: 'Request approved',
      message: `Your request was approved: ${action.summary}`,
    });
    return result;
  }

  async reject(agencyId: string, id: string, admin: AuthenticatedUser, reason?: string) {
    const action = await this.pendingActions.findByIdScopedOrThrow(id, agencyId);
    if (action.status !== 'pending') {
      throw new ConflictAppException('MANAGER_ACTION_ALREADY_DECIDED', 'This request was already decided.');
    }
    const adminRecord = await this.usersService.findByIdOrThrow(admin.userId as string);
    const rejected = await this.pendingActions.markDecided(
      id,
      'rejected',
      admin.userId as string,
      adminRecord.name,
      reason ?? null,
    );
    if (!rejected) {
      throw new ConflictAppException('MANAGER_ACTION_ALREADY_DECIDED', 'This request was already decided.');
    }
    await this.auditLog.record({
      agencyId,
      managerId: action.manager,
      managerName: action.managerName,
      permission: action.permission,
      targetType: action.targetType,
      targetId: action.targetId,
      summary: action.summary,
      status: 'rejected',
      decidedBy: admin.userId as string,
      decidedByName: adminRecord.name,
      relatedPendingActionId: action._id,
    });
    await this.notificationsService.create({
      agencyId,
      recipientId: action.manager,
      type: NotificationType.MANAGER_ACTION_DECIDED,
      title: 'Request rejected',
      message: `Your request was rejected: ${action.summary}${reason ? ` (${reason})` : ''}`,
    });
    return { success: true };
  }
}
