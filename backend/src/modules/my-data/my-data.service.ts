import { Injectable } from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { AttendanceService } from '../attendance/attendance.service';
import { CylinderProblemsService } from '../cylinder-problems/cylinder-problems.service';
import { DayCloseService } from '../day-close/day-close.service';
import { LedgerService } from '../ledger/ledger.service';
import { AuditLogService } from '../manager-actions/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrdersService } from '../orders/orders.service';
import { PickupRequestsService } from '../pickup-requests/pickup-requests.service';
import { UserRecord } from '../users/repositories/user.repository';
import { UsersService } from '../users/users.service';

const PAGE_SIZE = 100;
const MAX_ROWS = 5000;

type Page<T> = { data: T[]; total: number };

async function allPages<T>(load: (page: number, limit: number) => Promise<Page<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; rows.length < MAX_ROWS; page++) {
    const { data, total } = await load(page, PAGE_SIZE);
    rows.push(...data);
    if (data.length === 0 || rows.length >= total) break;
  }
  return rows;
}

/**
 * Everything stored about one person, for that person (DPDP). Fields are
 * picked one by one, so nothing internal or about somebody else slips in: no
 * password, sign-in tokens, OTPs or customer names.
 */
@Injectable()
export class MyDataService {
  constructor(
    private readonly users: UsersService,
    private readonly agencies: AgenciesService,
    private readonly orders: OrdersService,
    private readonly ledger: LedgerService,
    private readonly pickupRequests: PickupRequestsService,
    private readonly attendance: AttendanceService,
    private readonly dayClose: DayCloseService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly cylinderProblems: CylinderProblemsService,
  ) {}

  async collect(actor: AuthenticatedUser, now = new Date()) {
    const agencyId = actor.agencyId as string;
    const user = await this.users.findByIdScopedOrThrow(actor.userId as string, agencyId);
    const [agency, byRole, notifications] = await Promise.all([
      this.agencies.findByIdOrThrow(agencyId),
      this.collectForRole(actor, user),
      allPages((page, limit) => this.notifications.listForUser(user._id, { page, limit })),
    ]);
    return {
      madeAt: now,
      agency: agency.name,
      account: {
        name: user.name,
        email: user.email,
        phone: user.phone ?? null,
        role: user.role,
        language: user.locale,
        createdAt: user.createdAt ?? null,
        privacyAgreement: user.legalConsent ?? null,
        phonesWithNotifications: user.deviceTokens?.length ?? 0,
      },
      ...byRole,
      // Messages to staff name customers, so staff get the headings only.
      notifications: notifications.map((row) => ({
        at: row.createdAt,
        title: row.title,
        ...(user.role === Role.CONSUMER ? { message: row.message } : {}),
      })),
    };
  }

  private async collectForRole(actor: AuthenticatedUser, user: UserRecord): Promise<object> {
    switch (user.role) {
      case Role.CONSUMER:
        return this.collectForCustomer(actor, user);
      case Role.DELIVERY_AGENT:
        return this.collectForAgent(actor, user);
      case Role.MANAGER:
        return this.collectForManager(actor.agencyId as string, user);
      default:
        return {};
    }
  }

  private async collectForCustomer(actor: AuthenticatedUser, user: UserRecord) {
    const agencyId = actor.agencyId as string;
    const [orders, statement, pickups, problems] = await Promise.all([
      allPages((page, limit) => this.orders.listForUser(agencyId, actor, { page, limit })),
      this.ledger.getCustomerStatement(agencyId, user._id),
      allPages((page, limit) => this.pickupRequests.listForCustomer(agencyId, user._id, { page, limit })),
      allPages((page, limit) => this.cylinderProblems.list(agencyId, actor, { page, limit })),
    ]);
    return {
      customer: {
        address: user.address ?? null,
        area: user.area,
        location: user.location,
        gstin: user.gstin ?? null,
        prices: user.cylinderPrices,
        udharLimit: user.udharLimit,
        udharBalance: user.udharBalanceCache,
        cylindersHeld: { filled: user.filledInventory, empty: user.emptyInventory },
      },
      orders: orders.map((order) => ({
        id: order._id,
        placedAt: order.createdAt,
        status: order.status,
        cylinders: order.originQuantity,
        total: order.totalAmount,
        paid: order.amountCollected,
        payments: (order.paymentHistory ?? []).map(({ amount, method, receiptNumber, collectedAt }) => ({
          amount,
          method,
          receiptNumber: receiptNumber ?? null,
          at: collectedAt,
        })),
        rating: order.rating ?? null,
      })),
      udhar: statement.entries.map((entry) => ({
        at: entry.createdAt,
        type: entry.type,
        amount: entry.amount,
        balanceAfter: entry.balanceAfter,
        note: entry.note ?? null,
        order: entry.relatedOrder,
      })),
      pickupRequests: pickups.map((request) => ({
        at: request.createdAt,
        cylinderTypes: request.cylinderTypes,
        status: request.status,
        collected: request.collectedQuantities,
      })),
      cylinderProblems: problems.map((problem) => ({
        at: problem.createdAt,
        order: problem.order,
        cylinderType: problem.cylinderType,
        quantity: problem.quantity,
        problem: problem.problem,
        note: problem.note,
        status: problem.status,
        answer: problem.decisionNote,
        credited: problem.creditAmount,
      })),
    };
  }

  private async collectForAgent(actor: AuthenticatedUser, user: UserRecord) {
    const agencyId = actor.agencyId as string;
    const [deliveries, attendance, handovers] = await Promise.all([
      allPages((page, limit) => this.orders.listForUser(agencyId, actor, { page, limit })),
      allPages((page, limit) => this.attendance.listForUser(agencyId, user._id, { page, limit })),
      this.dayClose.listHandovers(agencyId, { agentId: user._id }),
    ]);
    return {
      agent: {
        onDuty: user.isAvailable,
        lastLocation: user.currentLocation,
        cylindersOnTruck: {
          filled: user.filledInventory,
          empty: user.emptyInventory,
          faulty: user.faultyInventory ?? {},
        },
      },
      deliveries: deliveries.map((order) => ({
        id: order._id,
        placedAt: order.createdAt,
        status: order.status,
        cylinders: order.originQuantity,
      })),
      attendance: attendance.map(({ date, status, totalWorkingMinutes, sessions, corrections }) => ({
        date,
        status,
        totalWorkingMinutes,
        sessions,
        corrections: (corrections ?? []).map(({ field, oldValue, newValue, reason, changedAt }) => ({
          field,
          oldValue,
          newValue,
          reason,
          changedAt,
        })),
      })),
      cashHandovers: handovers.map((handover) => ({
        submittedAt: handover.submittedAt,
        date: handover.date,
        declaredCash: handover.declaredCash,
        expectedCash: handover.expectedCash,
        countedCash: handover.countedCash,
        reason: handover.reason,
      })),
    };
  }

  private async collectForManager(agencyId: string, user: UserRecord) {
    const actions = await allPages((page, limit) =>
      this.auditLog.listForAgency(agencyId, { managerId: user._id, page, limit }),
    );
    return {
      manager: { warehouse: user.warehouse, permissions: user.managerPermissions },
      actions: actions.map((action) => ({
        at: action.createdAt,
        action: action.permission,
        summary: action.summary,
        status: action.status,
      })),
    };
  }
}
