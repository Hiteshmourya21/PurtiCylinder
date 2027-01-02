import { Inject, Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { TransactionContext } from '../../common/persistence/transaction.interface';
import {
  AppException,
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
  UnauthorizedAppException,
} from '../../common/exceptions/app.exception';
import { placeholderEmail } from '../../common/utils/placeholder-email.util';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { PERMISSIONS_BY_ROLE, PermissionOverrides } from './permissions/personal-permissions';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateSelfDto } from './dto/update-self.dto';
import { LegalConsentDto } from './dto/legal-consent.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { Contact, InventoryUpdate, USER_REPOSITORY, UserRepository } from './repositories/user.repository';
import { MailService } from '../../common/mail/mail.service';
import { AgenciesService } from '../agencies/agencies.service';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { PendingManagerActionsService } from '../manager-actions/pending-manager-actions.service';
import { AuditLogService } from '../manager-actions/audit-log.service';
import { PendingManagerActionTargetType } from '../manager-actions/schemas/pending-manager-action.schema';

export interface ListUsersFilters {
  search?: string;
  isActive?: boolean;
  owesUdhar?: boolean;
  page?: number;
  limit?: number;
}

// Plan limits per role. Managers have their own per-warehouse check below.
const ROLE_LIMITS: Partial<Record<Role, { key: string; code: string; message: (limit: number) => string }>> =
  {
    [Role.DELIVERY_AGENT]: {
      key: 'maxDeliveryAgents',
      code: 'DELIVERY_AGENT_LIMIT_REACHED',
      message: (limit) => `Your plan allows up to ${limit} delivery agent(s). Upgrade to add more.`,
    },
    [Role.CONSUMER]: {
      key: 'maxConsumers',
      code: 'CUSTOMER_LIMIT_REACHED',
      message: (limit) => `Your plan allows up to ${limit} customer(s). Upgrade to add more.`,
    },
  };

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly mailService: MailService,
    private readonly agenciesService: AgenciesService,
    private readonly pendingManagerActions: PendingManagerActionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Always called with a real (already-allocated) agency id — see AuthService.provisionAgency. */
  async createAgencyAdmin(
    params: { name: string; email: string; password: string; agencyId: string },
    ctx?: TransactionContext,
  ) {
    await this.assertEmailAvailable(params.email);
    const passwordHash = await bcrypt.hash(params.password, 10);
    return this.users.createAgencyAdmin(
      { name: params.name, email: params.email, passwordHash, agencyId: params.agencyId },
      ctx,
    );
  }

  /** The utility portal's one platform-operator role — never agency-scoped. */
  async createPlatformAdmin(params: { name: string; email: string; password: string }) {
    await this.assertEmailAvailable(params.email);
    const passwordHash = await bcrypt.hash(params.password, 10);
    return this.users.createPlatformAdmin({ name: params.name, email: params.email, passwordHash });
  }

  async createTenantUser(agencyId: string, dto: CreateUserDto) {
    await this.assertEmailAvailable(dto.email);
    if (dto.role === Role.MANAGER) {
      // Real (not just UI-hidden) gate — the warehouse-manager role is
      // Managing Pro's, same discipline as every other premium capability
      // in this codebase (see featureGating.md).
      const hasManagingPro = await this.agenciesService.hasFeature(agencyId, 'managingPro');
      if (!hasManagingPro) {
        throw new ConflictAppException(
          'MANAGING_PRO_NOT_ON_PLAN',
          'Managing Pro is not enabled for your agency. Ask your admin to add the Managing Pro add-on.',
        );
      }
      if (dto.warehouseId) await this.assertManagerLimitNotReached(agencyId, dto.warehouseId);
    }
    const limit = ROLE_LIMITS[dto.role];
    if (limit) {
      await this.agenciesService.assertWithinLimit(
        agencyId,
        limit.key,
        () => this.users.countByRole(agencyId, dto.role),
        limit,
      );
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.users.createTenantUser({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role,
      phone: dto.phone,
      address: dto.address,
      area: dto.area,
      agencyId,
      location: dto.location,
      locationLocked: dto.locationLocked,
      warehouseId: dto.warehouseId,
      managerPermissions: dto.managerPermissions,
    });
    // select: false on passwordHash only guards future queries, not a
    // just-created in-memory record — strip it here too.
    const { passwordHash: _passwordHash, ...safe } = created;

    this.mailService
      .sendOnboardingEmail({ name: dto.name, email: dto.email, password: dto.password, role: dto.role })
      .catch(() => undefined); // MailService already logs internally

    return safe;
  }

  countCustomers(agencyId: string): Promise<number> {
    return this.users.countByRole(agencyId, Role.CONSUMER);
  }

  findTakenContacts(agencyId: string, contacts: Contact[]) {
    return this.users.findTakenContacts(agencyId, contacts);
  }

  /** Nobody knows the password behind it, so the account can't sign in until it gets a real one. */
  unusablePasswordHash(): Promise<string> {
    return bcrypt.hash(randomBytes(32).toString('base64'), 10);
  }

  /** No welcome emails: a list can be longer than a day's email allowance. */
  async createImportedCustomers(
    agencyId: string,
    customers: { name: string; phone: string; email: string; address: string; area: string; udhar: number }[],
    passwordHash: string,
    ctx: TransactionContext,
  ): Promise<string[]> {
    const placeholders = customers.map(({ phone }) => placeholderEmail(agencyId, phone));
    // Still held by a customer whose phone was changed later.
    const { emails: taken } = await this.users.findTakenContacts(
      agencyId,
      customers.map(({ phone }, i) => ({ phone, email: placeholders[i] })),
    );
    return this.users.createCustomers(
      agencyId,
      customers.map(({ name, phone, email, address, area, udhar }, i) => ({
        name,
        phone,
        email:
          email || (taken.has(placeholders[i]) ? placeholderEmail(agencyId, phone, true) : placeholders[i]),
        address: address || undefined,
        area: area || undefined,
        udharBalance: udhar,
      })),
      passwordHash,
      ctx,
    );
  }

  private async assertEmailAvailable(email: string) {
    if (await this.users.existsByEmail(email)) {
      throw new ConflictAppException('EMAIL_ALREADY_REGISTERED', 'This email is already registered.');
    }
  }

  /**
   * Default 1 manager per warehouse — a Plan limit (`limits.maxManagersPerWarehouse`),
   * not a tenant-admin setting, same shape as WarehousesService.create's own
   * maxWarehouses check. Configurable per-agency from the utility portal for
   * an agency that genuinely needs more than one manager on a single
   * warehouse.
   */
  private async assertManagerLimitNotReached(agencyId: string, warehouseId: string): Promise<void> {
    const [{ limits }, existingManagers] = await Promise.all([
      this.agenciesService.getResolvedConfiguration(agencyId),
      this.users.listByAgency(agencyId, Role.MANAGER),
    ]);
    const maxPerWarehouse = limits.maxManagersPerWarehouse ?? 1;
    const currentCount = existingManagers.filter((m) => m.warehouse === warehouseId).length;
    // -1 is "Unlimited".
    if (maxPerWarehouse !== -1 && currentCount >= maxPerWarehouse) {
      throw new ConflictAppException(
        'MANAGER_LIMIT_REACHED',
        `This plan allows up to ${maxPerWarehouse} manager(s) per warehouse.`,
      );
    }
  }

  /**
   * Non-throwing check backing assertManagerAllowed below, and for call
   * sites that need a yes/no rather than a thrown exception (e.g. deciding
   * whether to strip the delivery OTP). True for Role.ADMIN always; for
   * Role.MANAGER, true only when the specific permission is enabled; false
   * for every other role. `requiresApproval` is read from the stored
   * setting but not yet acted on anywhere — see ManagerPermissionSetting's
   * own comment; that's the Increment 2 approval-workflow piece.
   */
  async hasManagerPermission(user: AuthenticatedUser, permission: ManagerPermissionKey): Promise<boolean> {
    if (user.role === Role.ADMIN) return true;
    if (user.role !== Role.MANAGER) return false;
    // Re-checked on every call, not just at manager-creation time — if the
    // agency's Managing Pro add-on is later removed, every existing
    // manager's gated actions stop working immediately, same discipline as
    // AttendanceService/PerformanceTargetsService's own per-call checks.
    const hasManagingPro = await this.agenciesService.hasFeature(user.agencyId as string, 'managingPro');
    if (!hasManagingPro) return false;
    const manager = await this.findByIdOrThrow(user.userId as string);
    return manager.managerPermissions?.[permission]?.enabled === true;
  }

  /**
   * The real access-control check for every Manager-gated action. Every
   * gated service method calls this before doing anything; the route-level
   * @Roles(...) guard alone is never sufficient (it only says "an admin or
   * a manager may call this route," not "which manager may do what").
   */
  async assertManagerAllowed(user: AuthenticatedUser, permission: ManagerPermissionKey): Promise<void> {
    if (await this.hasManagerPermission(user, permission)) return;
    throw new ForbiddenAppException('MANAGER_PERMISSION_DENIED', 'You do not have permission to do this.');
  }

  /**
   * Increment 2 — the 2-step-verification piece. Orthogonal to
   * hasManagerPermission/assertManagerAllowed (which answer "is this
   * manager allowed to do this at all"): this answers "does THIS specific
   * grant require admin sign-off before it takes effect." Always false for
   * admin/non-manager; only ever true when the manager's own stored
   * ManagerPermissionSetting for this permission has requiresApproval set.
   * A call site should only call this after its own assertManagerAllowed
   * check already passed.
   */
  async managerActionRequiresApproval(
    user: AuthenticatedUser | undefined,
    permission: ManagerPermissionKey,
  ): Promise<boolean> {
    if (!user || user.role !== Role.MANAGER) return false;
    const manager = await this.findByIdOrThrow(user.userId as string);
    return manager.managerPermissions?.[permission]?.requiresApproval === true;
  }

  /**
   * Defers a gated action instead of running it — called by a gated
   * service method once managerActionRequiresApproval returns true. The
   * admins are told by ManagerApprovalsService (see
   * PendingManagerActionsService's own comment on why not from here).
   */
  async enqueueManagerAction(params: {
    agencyId: string;
    manager: AuthenticatedUser;
    permission: ManagerPermissionKey;
    targetType: PendingManagerActionTargetType;
    targetId: string | null;
    summary: string;
    payload: Record<string, unknown>;
  }) {
    const managerRecord = await this.findByIdOrThrow(params.manager.userId as string);
    const pending = await this.pendingManagerActions.enqueue({
      agencyId: params.agencyId,
      managerId: params.manager.userId as string,
      managerName: managerRecord.name,
      permission: params.permission,
      targetType: params.targetType,
      targetId: params.targetId,
      summary: params.summary,
      payload: params.payload,
    });
    await this.auditLog.record({
      agencyId: params.agencyId,
      managerId: params.manager.userId as string,
      managerName: managerRecord.name,
      permission: params.permission,
      targetType: params.targetType,
      targetId: params.targetId,
      summary: params.summary,
      status: 'pending_approval',
      relatedPendingActionId: pending._id,
    });
    return pending;
  }

  /**
   * The audit-trail write for a manager action that ran immediately (no
   * approval required, or this is a post-approval replay) — the "completed"
   * counterpart to enqueueManagerAction's "pending_approval" entry. A no-op
   * for an admin actor: this trail is deliberately manager-only, see
   * AuditLogEntry's own comment.
   */
  async recordManagerAudit(params: {
    agencyId: string;
    actor: AuthenticatedUser | undefined;
    permission: ManagerPermissionKey;
    targetType: PendingManagerActionTargetType;
    targetId: string | null;
    summary: string;
  }): Promise<void> {
    if (!params.actor || params.actor.role !== Role.MANAGER) return;
    const managerRecord = await this.findByIdOrThrow(params.actor.userId as string);
    await this.auditLog.record({
      agencyId: params.agencyId,
      managerId: params.actor.userId as string,
      managerName: managerRecord.name,
      permission: params.permission,
      targetType: params.targetType,
      targetId: params.targetId,
      summary: params.summary,
      status: 'completed',
    });
  }

  findCustomersByPhoneWithPassword(phone: string) {
    return this.users.findCustomersByPhoneWithPassword(phone);
  }

  /** For an invite: the owner passes the new password on, and the customer can change it. */
  async setCustomerPassword(agencyId: string, customerId: string, password: string): Promise<void> {
    const customer = await this.findByIdScopedOrThrow(customerId, agencyId);
    if (customer.role !== Role.CONSUMER) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }
    if (customer.deletedAt || !customer.isActive) {
      throw new ConflictAppException('CUSTOMER_INACTIVE', 'Turn this customer’s login on first.');
    }
    await this.users.setPasswordHash(customerId, await bcrypt.hash(password, 10));
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user) throw new NotFoundAppException('USER_NOT_FOUND', 'User not found.');

    const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedAppException('INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.users.setPasswordHash(userId, passwordHash);
  }

  /** For an action that must be confirmed by the person, not just by an open session. 400, not 401, so the app doesn't take it for an expired session. */
  async assertPassword(userId: string, password: string): Promise<void> {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppException('INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }
  }

  /** Only the account-deletion module may call this: it checks first that nothing is left to settle. */
  async erasePersonalData(userId: string): Promise<void> {
    await this.users.erasePersonalData(userId, await bcrypt.hash(randomUUID(), 10));
  }

  async registerDeviceToken(userId: string, token: string, previousToken?: string) {
    // A device's FCM token rotates (reinstall, data clear, Firebase
    // Installation reset) — without swapping out the previous value, stale
    // tokens accumulate in deviceTokens forever instead of being replaced,
    // some of them silently undeliverable. See App/src/push/registerPush.ts.
    if (previousToken && previousToken !== token) {
      this.logger.log(`Replacing stale device token (suffix …${previousToken.slice(-8)}) for user ${userId}`);
      await this.users.removeDeviceTokens(userId, [previousToken]);
    }
    this.logger.log(`Registering device token for user ${userId} (token suffix …${token.slice(-8)})`);
    await this.users.addDeviceToken(userId, token);
  }

  getDeviceTokens(userId: string) {
    return this.users.getDeviceTokens(userId);
  }

  removeDeviceTokens(userId: string, tokens: string[]) {
    return this.users.removeDeviceTokens(userId, tokens);
  }

  findByEmailWithPassword(email: string) {
    return this.users.findByEmailWithPassword(email);
  }

  async findByIdOrThrow(id: string, ctx?: TransactionContext) {
    const user = await this.users.findById(id, ctx);
    if (!user) throw new NotFoundAppException('USER_NOT_FOUND', 'User not found.');
    return user;
  }

  /** Nullable, agency-scoped — never throws. For callers that treat "not found"/"wrong agency" as the same as "no data" rather than an error (e.g. a ledger statement for a customer who may not exist). */
  async findByIdScopedOrNull(id: string, agencyId: string) {
    const user = await this.users.findById(id);
    if (!user || user.agency !== agencyId) return null;
    return user;
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const user = await this.findByIdOrThrow(id);
    assertSameAgency(user.agency, agencyId, 'USER_NOT_IN_AGENCY');
    return user;
  }

  /** Plain array, no pagination — for internal callers (notifications fan-out, etc.) that need "all of them". */
  listByAgency(agencyId: string, role?: Role) {
    return this.users.listByAgency(agencyId, role);
  }

  listActiveCustomersByIds(agencyId: string, ids: string[]) {
    return ids.length > 0 ? this.users.listActiveCustomersByIds(agencyId, ids) : Promise.resolve([]);
  }

  /** Whose orders a search on the order list should find. */
  findCustomerIds(agencyId: string, search: string): Promise<string[]> {
    return this.users.findCustomerIds(agencyId, search);
  }

  /** Paginated + searchable — for the admin list UI. */
  async searchByAgency(agencyId: string, role: Role | undefined, filters: ListUsersFilters) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 200);
    const { data, total } = await this.users.searchByAgency(agencyId, role, filters);
    return { data, total, page, limit };
  }

  // Fields a manager may never set on another user, regardless of which
  // permissions they've been granted — pricing/credit/active-status/
  // warehouse-assignment/permission-editing stay admin-only, matching
  // manager-permission.enum.ts's own "deliberately excluded" list.
  private static readonly MANAGER_RESTRICTED_UPDATE_FIELDS = [
    'cylinderPrices',
    'udharLimit',
    'isActive',
    'warehouseId',
    'managerPermissions',
  ] as const;

  async update(
    id: string,
    agencyId: string,
    dto: UpdateUserDto,
    actor?: AuthenticatedUser,
    bypassApprovalGate = false,
  ) {
    const existing = await this.findByIdScopedOrThrow(id, agencyId);
    if (existing.deletedAt) {
      throw new ConflictAppException(
        'ACCOUNT_DELETED',
        'This account was deleted and can no longer be changed.',
      );
    }

    let primaryPermission: ManagerPermissionKey | null = null;
    if (actor?.role === Role.MANAGER) {
      if (existing.role !== Role.CONSUMER && existing.role !== Role.DELIVERY_AGENT) {
        throw new ForbiddenAppException(
          'MANAGER_PERMISSION_DENIED',
          'A manager can only edit customer or delivery-agent profiles.',
        );
      }
      const attemptedRestrictedField = UsersService.MANAGER_RESTRICTED_UPDATE_FIELDS.find(
        (field) => dto[field] !== undefined,
      );
      if (attemptedRestrictedField) {
        throw new ForbiddenAppException(
          'MANAGER_PERMISSION_DENIED',
          'You do not have permission to do this.',
        );
      }
      primaryPermission =
        dto.location !== undefined
          ? ManagerPermissionKey.UPDATE_CUSTOMER_LOCATION
          : ManagerPermissionKey.EDIT_PROFILE;
      await this.assertManagerAllowed(actor, primaryPermission);
      // Every other field in the same call (name/phone/address/area) also
      // needs editProfile even when location is what triggered the check
      // above — a manager with only updateCustomerLocation shouldn't be
      // able to smuggle a name change through the same request.
      const alsoNeedsEditProfile =
        dto.location !== undefined && Object.keys(dto).some((k) => k !== 'location');
      if (alsoNeedsEditProfile) {
        await this.assertManagerAllowed(actor, ManagerPermissionKey.EDIT_PROFILE);
      }

      if (!bypassApprovalGate) {
        const permissionsInPlay = alsoNeedsEditProfile
          ? [primaryPermission, ManagerPermissionKey.EDIT_PROFILE]
          : [primaryPermission];
        const anyRequiresApproval = (
          await Promise.all(permissionsInPlay.map((p) => this.managerActionRequiresApproval(actor, p)))
        ).some(Boolean);
        if (anyRequiresApproval) {
          const pending = await this.enqueueManagerAction({
            agencyId,
            manager: actor,
            permission: primaryPermission,
            targetType: 'user',
            targetId: id,
            summary: `Update ${existing.role} profile for ${existing.name}`,
            payload: { id, dto },
          });
          return { pending: true as const, pendingActionId: pending._id };
        }
      }
    }

    const { warehouseId, ...rest } = dto;
    if (warehouseId !== undefined && warehouseId !== existing.warehouse) {
      if (existing.role === Role.MANAGER) await this.assertManagerLimitNotReached(agencyId, warehouseId);
    }
    const updated = await this.users.update(id, {
      ...rest,
      ...(warehouseId !== undefined ? { warehouse: warehouseId } : {}),
    });
    if (primaryPermission) {
      await this.recordManagerAudit({
        agencyId,
        actor,
        permission: primaryPermission,
        targetType: 'user',
        targetId: id,
        summary: `Update ${existing.role} profile for ${existing.name}`,
      });
    }
    return updated;
  }

  /** One agent's or customer's own rules. Null follows Settings again. */
  async setPermissions(agencyId: string, id: string, changes: PermissionOverrides) {
    const person = await this.findByIdScopedOrThrow(id, agencyId);
    if (person.deletedAt) {
      throw new ConflictAppException(
        'ACCOUNT_DELETED',
        'This account was deleted and can no longer be changed.',
      );
    }
    const allowed: string[] = PERMISSIONS_BY_ROLE[person.role] ?? [];
    const keys = Object.entries(changes)
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key);
    if (keys.length === 0 || keys.some((key) => !allowed.includes(key))) {
      throw new AppException('PERMISSION_NOT_FOR_ROLE', 'This permission is not for this person.');
    }
    return this.users.setPermissionOverrides(id, changes);
  }

  async updateSelf(userId: string, dto: UpdateSelfDto) {
    if (dto.location) {
      const user = await this.findByIdOrThrow(userId);
      if (user.locationLocked) {
        throw new ForbiddenAppException(
          'LOCATION_LOCKED',
          'Your delivery location is locked by your agency admin. Contact them to update it.',
        );
      }
    }
    return this.users.update(userId, { ...dto });
  }

  /** Agreeing again to the same version keeps the first date. */
  async recordLegalConsent(userId: string, { version, locale }: LegalConsentDto) {
    const user = await this.findByIdOrThrow(userId);
    if (user.legalConsent?.version === version) return user;
    return this.users.update(userId, { legalConsent: { version, locale, acceptedAt: new Date() } });
  }

  async updateOwnLocation(userId: string, location: { lat: number; lng: number }) {
    return this.users.updateLocation(userId, location);
  }

  async setOwnDestination(userId: string, location: { lat: number; lng: number }) {
    return this.users.setDestination(userId, location);
  }

  async setAvailability(userId: string, isAvailable: boolean) {
    return this.users.setAvailability(userId, isAvailable);
  }

  /** Managing Pro — assigns/clears a delivery agent's Shift (null = unassigned, never classified late/absent). */
  setShift(userId: string, shiftId: string | null) {
    return this.users.update(userId, { shift: shiftId });
  }

  /** Delivery agents currently sharing a location — for the admin live-tracking view. */
  listAgentsWithLocation(agencyId: string) {
    return this.users.listAgentsWithLocation(agencyId);
  }

  /**
   * Persists a user's full updated inventory map(s) — e.g. a delivery
   * agent's truck stock or a consumer's home stock. The caller (OrdersService)
   * computes the new values and any business-rule checks (insufficient
   * stock, etc.) itself; this is a pure persistence operation, not a
   * user-domain rule.
   */
  setInventory(userId: string, data: InventoryUpdate, ctx?: TransactionContext) {
    return this.users.setInventory(userId, data, ctx);
  }

  /** Persists the caller-computed new udhar balance — the balance math and limit checks are LedgerService's business rules, not a user-domain concern. */
  setUdharBalance(userId: string, balance: number, ctx?: TransactionContext) {
    return this.users.setUdharBalance(userId, balance, ctx);
  }

  sumCustomerCylinders(agencyId: string, top: number) {
    return this.users.sumCustomerCylinders(agencyId, top);
  }

  getUdharOutstandingSummary(agencyId: string) {
    return this.users.getUdharOutstandingSummary(agencyId);
  }

  /** Persists the caller-computed full session-slot state — the single-session policy (which slot(s) to touch/clear per role) is AuthService's business rule, not a user-domain concern. */
  setSessionTokens(userId: string, tokens: { web: string | null; app: string | null }) {
    return this.users.setSessionTokens(userId, tokens);
  }
}
