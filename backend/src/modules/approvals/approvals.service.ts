import { Injectable, OnModuleInit } from '@nestjs/common';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { CylinderProblemsService } from '../cylinder-problems/cylinder-problems.service';
import { CylinderProblemWish } from '../cylinder-problems/schemas/cylinder-problem.schema';
import { DayCloseService } from '../day-close/day-close.service';
import { PendingManagerActionsService } from '../manager-actions/pending-manager-actions.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ApprovalKind, requestRef } from '../notifications/request-ref';
import { OrderListFilters, OrdersService } from '../orders/orders.service';
import { PickupRequestsService } from '../pickup-requests/pickup-requests.service';
import { UsersService } from '../users/users.service';

export interface Approval {
  ref: string;
  kind: ApprovalKind;
  requestedAt: Date;
  /** The record the request is about: an order, a manager's request, a pickup, ... */
  subject: Record<string, any>;
}

const EACH = 100;
const NOT_DELIVERED = [
  OrderStatus.PENDING,
  OrderStatus.ASSIGNED,
  OrderStatus.PICKED_UP,
  OrderStatus.IN_TRANSIT,
  OrderStatus.PARTIAL_DELIVERY,
].join(',');

/**
 * What waits for this person's answer, read from the requests themselves. So a
 * request leaves the list however it was settled: answered here, on Today, by
 * someone else, or because the order was cancelled. Answering goes through each
 * request's own endpoint; nothing is decided here.
 */
@Injectable()
export class ApprovalsService implements OnModuleInit {
  constructor(
    private readonly orders: OrdersService,
    private readonly users: UsersService,
    private readonly agencies: AgenciesService,
    private readonly managerActions: PendingManagerActionsService,
    private readonly problems: CylinderProblemsService,
    private readonly dayClose: DayCloseService,
    private readonly pickups: PickupRequestsService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    this.notifications.usePendingRequests(async (user) => (await this.collect(user)).map(({ ref }) => ref));
  }

  /** Newest first. `total` counts them all, also when `data` is cut short. */
  async listFor(user: AuthenticatedUser, limit = 20) {
    const all = await this.collect(user);
    return { data: all.slice(0, Math.min(Math.max(limit, 1), EACH)), total: all.length };
  }

  private async collect(user: AuthenticatedUser): Promise<Approval[]> {
    const lists = await Promise.all(this.sourcesFor(user));
    return lists.flat().sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime());
  }

  // No request ever waits for a delivery agent, so they have no source.
  private sourcesFor(user: AuthenticatedUser): Promise<Approval[]>[] {
    if (user.role === Role.CONSUMER) return [this.pickupsOf(user)];
    if (user.role !== Role.ADMIN && user.role !== Role.MANAGER) return [];
    const forOffice = [
      this.ordersFor(user, 'completion', ManagerPermissionKey.COMPLETE_DELIVERY, { completionPending: true }),
      this.ordersFor(user, 'extra_load', ManagerPermissionKey.APPROVE_EXTRA_LOAD, { extraLoadPending: true }),
      this.slotsFor(user),
      this.problemsFor(user),
      this.pickupsWithoutPhone(user),
    ];
    return user.role === Role.ADMIN
      ? [...forOffice, this.managerActionsOf(user), this.handoversOf(user)]
      : forOffice;
  }

  private async ordersFor(
    user: AuthenticatedUser,
    kind: ApprovalKind,
    permission: ManagerPermissionKey,
    filters: OrderListFilters,
  ): Promise<Approval[]> {
    if (!(await this.users.hasManagerPermission(user, permission))) return [];
    const { data } = await this.orders.listForUser(user.agencyId as string, user, {
      ...filters,
      limit: EACH,
    });
    return data.map((order) => {
      const askedAt =
        kind === 'completion'
          ? order.completionRequest?.at
          : kind === 'extra_load'
            ? (order.extraLoad?.requestedAt ?? order.updatedAt)
            : order.createdAt;
      return this.approval(kind, order, askedAt);
    });
  }

  private async slotsFor(user: AuthenticatedUser): Promise<Approval[]> {
    if (!(await this.agencies.hasFeature(user.agencyId as string, 'deliveryPro'))) return [];
    return this.ordersFor(user, 'delivery_slot', ManagerPermissionKey.CONFIRM_DELIVERY_SLOT, {
      needsSlotConfirmation: true,
      status: NOT_DELIVERED,
    });
  }

  private async problemsFor(user: AuthenticatedUser): Promise<Approval[]> {
    if (!(await this.users.hasManagerPermission(user, ManagerPermissionKey.ASSIGN_ORDER))) return [];
    const { data } = await this.problems.list(user.agencyId as string, user, {
      status: 'reported',
      limit: EACH,
    });
    return data
      .filter((problem) => user.role === Role.ADMIN || problem.wish !== CylinderProblemWish.MONEY) // Only the owner gives money back.
      .map((problem) => this.approval('cylinder_problem', problem, problem.createdAt));
  }

  private async managerActionsOf(user: AuthenticatedUser): Promise<Approval[]> {
    const agencyId = user.agencyId as string;
    if (!(await this.agencies.hasFeature(agencyId, 'managingPro'))) return [];
    const { data } = await this.managerActions.listForAgency(agencyId, { status: 'pending', limit: EACH });
    return data.map((action) => this.approval('manager_action', action, action.createdAt));
  }

  private async handoversOf(user: AuthenticatedUser): Promise<Approval[]> {
    const waiting = await this.dayClose.listWaiting(user.agencyId as string);
    return waiting.map((handover) => this.approval('handover', handover, handover.submittedAt));
  }

  private async pickupsOf(user: AuthenticatedUser): Promise<Approval[]> {
    const { data } = await this.pickups.listForCustomer(user.agencyId as string, user.userId as string, {
      status: 'pending',
      limit: EACH,
    });
    return data.map((request) => this.approval('pickup', request, request.createdAt));
  }

  private async pickupsWithoutPhone(user: AuthenticatedUser): Promise<Approval[]> {
    const requests = await this.pickups.listForOffice(user, EACH);
    return requests.map((request) => this.approval('pickup', request, request.createdAt));
  }

  private approval(kind: ApprovalKind, subject: { _id: string }, at?: Date | string | null): Approval {
    return { ref: requestRef(kind, subject._id), kind, requestedAt: new Date(at ?? 0), subject };
  }
}
