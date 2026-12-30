import { Inject, Injectable } from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import {
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { MailService } from '../../common/mail/mail.service';
import { AgenciesService } from '../agencies/agencies.service';
import { AttendanceService } from '../attendance/attendance.service';
import { CylinderProblemsService } from '../cylinder-problems/cylinder-problems.service';
import { DeliveryPhotosService } from '../delivery-photos/delivery-photos.service';
import { IntelligenceActionsService } from '../intelligence/intelligence-actions.service';
import { AuditLogService } from '../manager-actions/audit-log.service';
import { PendingManagerActionsService } from '../manager-actions/pending-manager-actions.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { OrdersService } from '../orders/orders.service';
import { AgentCashService } from '../orders/services/agent-cash.service';
import { TaxInvoiceService } from '../orders/services/tax-invoice.service';
import { UserRecord } from '../users/repositories/user.repository';
import { UsersService } from '../users/users.service';
import {
  ACCOUNT_DELETION_REQUEST_REPOSITORY,
  AccountDeletionRequestRepository,
} from './repositories/account-deletion-request.repository';

/** Something to settle before the account can go. The frontend words each `type`. */
export interface DeletionBlocker {
  type: 'open_orders' | 'udhar' | 'cylinders' | 'cash';
  amount: number;
}

export interface DeletionState {
  /** True once the data is gone. */
  deleted: boolean;
  requestedAt: Date | null;
  /** An owner's deletion closes the agency, so the platform finishes it. */
  closesAgency: boolean;
  blockers: DeletionBlocker[];
}

const DELETABLE_BY_ADMIN: Role[] = [Role.CONSUMER, Role.DELIVERY_AGENT, Role.MANAGER];
const PLATFORM_LIST_LIMIT = 50;

function countCylinders(...maps: (Record<string, number> | undefined)[]): number {
  return maps.reduce(
    (sum, map) => sum + Object.values(map ?? {}).reduce((total, qty) => total + Math.max(0, qty), 0),
    0,
  );
}

/**
 * Erasing an account (DPDP, Google Play). Personal data goes; orders, khata
 * and counts stay under "Deleted user", because the agency needs its books.
 * Someone who still owes or holds something waits until it is settled: their
 * name and phone are how the agency reaches them.
 */
@Injectable()
export class AccountDeletionService {
  constructor(
    @Inject(ACCOUNT_DELETION_REQUEST_REPOSITORY)
    private readonly requests: AccountDeletionRequestRepository,
    private readonly users: UsersService,
    private readonly agencies: AgenciesService,
    private readonly orders: OrdersService,
    private readonly agentCash: AgentCashService,
    private readonly notifications: NotificationsService,
    private readonly attendance: AttendanceService,
    private readonly pendingManagerActions: PendingManagerActionsService,
    private readonly auditLog: AuditLogService,
    private readonly insights: IntelligenceActionsService,
    private readonly mail: MailService,
    private readonly taxInvoices: TaxInvoiceService,
    private readonly deliveryPhotos: DeliveryPhotosService,
    private readonly cylinderProblems: CylinderProblemsService,
  ) {}

  async getOwnState(actor: AuthenticatedUser): Promise<DeletionState> {
    return this.stateOf(await this.users.findByIdOrThrow(actor.userId as string));
  }

  async requestOwn(actor: AuthenticatedUser, password: string): Promise<DeletionState> {
    const userId = actor.userId as string;
    await this.users.assertPassword(userId, password);
    return this.request(await this.users.findByIdOrThrow(userId), userId);
  }

  async cancelOwn(actor: AuthenticatedUser): Promise<DeletionState> {
    await this.requests.finish(actor.userId as string, 'cancelled');
    return this.getOwnState(actor);
  }

  async getStateFor(agencyId: string, userId: string): Promise<DeletionState> {
    return this.stateOf(await this.users.findByIdScopedOrThrow(userId, agencyId));
  }

  /** An admin, for someone who asked them in person. `force` skips what is still to be settled. */
  async requestFor(
    agencyId: string,
    adminId: string,
    userId: string,
    force: boolean,
  ): Promise<DeletionState> {
    const user = await this.users.findByIdScopedOrThrow(userId, agencyId);
    if (!DELETABLE_BY_ADMIN.includes(user.role) || (await this.isOwner(user))) {
      throw new ForbiddenAppException(
        'CANNOT_DELETE_THIS_ACCOUNT',
        'You can delete customer, delivery agent and manager accounts only.',
      );
    }
    return this.request(user, adminId, force);
  }

  async listForPlatform() {
    const rows = await this.requests.listWaitingWithNames(PLATFORM_LIST_LIMIT);
    return rows
      .filter((row) => row.user && row.agency)
      .map((row) => ({
        _id: row._id,
        requestedAt: row.requestedAt,
        role: row.role,
        user: row.user!,
        agency: { _id: row.agency!._id, name: row.agency!.name },
        closesAgency: row.agency!.owner === row.user!._id,
      }));
  }

  /**
   * The platform finishes a request whatever is still open. For an owner this
   * closes the agency: it is archived first, so nobody works in it meanwhile,
   * and the owner goes last, so a failure half-way can be run again.
   */
  async completeByPlatform(requestId: string): Promise<{ erased: number }> {
    const request = await this.requests.findWaitingById(requestId);
    if (!request) {
      throw new NotFoundAppException('DELETION_REQUEST_NOT_FOUND', 'This request is no longer waiting.');
    }
    const user = await this.users.findByIdOrThrow(request.user);
    if (!(await this.isOwner(user))) {
      await this.erase(user);
      return { erased: 1 };
    }
    const agencyId = user.agency as string;
    await this.agencies.archive(agencyId);
    const others = (await this.users.listByAgency(agencyId)).filter((other) => other._id !== user._id);
    for (const other of others) await this.erase(other);
    await this.erase(user);
    return { erased: others.length + 1 };
  }

  /** Waiting requests that nothing holds up any more. Owners always wait for the platform. */
  async listWaitingUserIds(): Promise<string[]> {
    return (await this.requests.listWaiting()).map((request) => request.user);
  }

  async finishIfSettled(userId: string): Promise<boolean> {
    const user = await this.users.findByIdOrThrow(userId);
    if ((await this.isOwner(user)) || (await this.findBlockers(user)).length > 0) return false;
    await this.erase(user);
    return true;
  }

  private async request(user: UserRecord, requestedBy: string, force = false): Promise<DeletionState> {
    if (user.deletedAt) {
      throw new ConflictAppException('ACCOUNT_DELETED', 'This account was already deleted.');
    }
    const closesAgency = await this.isOwner(user);
    const blockers = closesAgency || force ? [] : await this.findBlockers(user);
    const { request, isNew } = await this.requests.open({
      agencyId: user.agency as string,
      userId: user._id,
      role: user.role,
      requestedBy,
    });
    if (!closesAgency && blockers.length === 0) {
      await this.erase(user);
      return { deleted: true, requestedAt: request.requestedAt, closesAgency, blockers };
    }
    if (isNew) {
      if (closesAgency) void this.mail.sendOwnerDeletionAlert();
      else if (requestedBy === user._id) await this.notifyAdmins(user);
    }
    return { deleted: false, requestedAt: request.requestedAt, closesAgency, blockers };
  }

  private async stateOf(user: UserRecord): Promise<DeletionState> {
    const closesAgency = await this.isOwner(user);
    const [request, blockers] = await Promise.all([
      this.requests.findWaiting(user._id),
      closesAgency || user.deletedAt ? [] : this.findBlockers(user),
    ]);
    return {
      deleted: !!user.deletedAt,
      requestedAt: request?.requestedAt ?? null,
      closesAgency,
      blockers,
    };
  }

  private async isOwner(user: UserRecord): Promise<boolean> {
    if (user.role !== Role.ADMIN || !user.agency) return false;
    return (await this.agencies.findByIdOrThrow(user.agency)).owner === user._id;
  }

  private async findBlockers(user: UserRecord): Promise<DeletionBlocker[]> {
    const agencyId = user.agency as string;
    const cylinders = countCylinders(user.filledInventory, user.emptyInventory, user.faultyInventory);
    // A faulty cylinder to swap is work left, like an open order.
    const openProblems = await this.cylinderProblems.countOpen(agencyId, user._id);
    let found: DeletionBlocker[] = [];
    if (user.role === Role.CONSUMER) {
      found = [
        { type: 'open_orders', amount: (await this.orders.countOpenForCustomer(agencyId, user._id)) + openProblems },
        // Negative means the agency owes the customer. That is unsettled too.
        { type: 'udhar', amount: user.udharBalanceCache ?? 0 },
        { type: 'cylinders', amount: cylinders },
      ];
    } else if (user.role === Role.DELIVERY_AGENT) {
      found = [
        { type: 'open_orders', amount: (await this.orders.countActiveForAgent(agencyId, user._id)) + openProblems },
        { type: 'cash', amount: await this.agentCash.uncountedFor(agencyId, user._id) },
        { type: 'cylinders', amount: cylinders },
      ];
    }
    return found.filter((blocker) => blocker.amount !== 0);
  }

  /** The user goes last: until then the request still waits, so a failure is simply run again. */
  private async erase(user: UserRecord): Promise<void> {
    const agencyId = user.agency as string;
    await this.notifications.deleteForUser(agencyId, user._id);
    await this.attendance.erasePersonalData(agencyId, user._id);
    await this.pendingManagerActions.eraseUser(agencyId, user._id);
    await this.auditLog.eraseUser(agencyId, user._id);
    await this.insights.deleteForEntity(agencyId, user._id);
    if (user.role === Role.CONSUMER) {
      await this.taxInvoices.eraseBuyer(agencyId, user._id);
      await this.deliveryPhotos.eraseForCustomer(agencyId, user._id);
      await this.cylinderProblems.eraseForCustomer(agencyId, user._id);
    }
    await this.users.erasePersonalData(user._id);
    await this.requests.finish(user._id, 'done');
  }

  private async notifyAdmins(user: UserRecord): Promise<void> {
    const agencyId = user.agency as string;
    const admins = await this.users.listByAgency(agencyId, Role.ADMIN);
    await this.notifications.createMany(
      admins.map((admin) => ({
        agencyId,
        recipientId: admin._id,
        type:
          user.role === Role.CONSUMER
            ? NotificationType.CUSTOMER_DELETION_REQUESTED
            : NotificationType.AGENT_DELETION_REQUESTED,
        title: 'Account deletion requested',
        message: `${user.name} asked to delete their account. Settle what is open and it finishes by itself.`,
        // Links to the person, and lets the erase find and delete this message.
        relatedCustomerId: user._id,
      })),
    );
  }
}
