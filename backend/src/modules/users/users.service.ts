import { Inject, Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { TransactionContext } from '../../common/persistence/transaction.interface';
import {
  ConflictAppException,
  NotFoundAppException,
  UnauthorizedAppException,
} from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { Role } from '../../common/enums/role.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateSelfDto } from './dto/update-self.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { InventoryUpdate, USER_REPOSITORY, UserRepository } from './repositories/user.repository';
import { MailService } from '../../common/mail/mail.service';

export interface ListUsersFilters {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly mailService: MailService,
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
    });
    // select: false on passwordHash only guards future queries, not a
    // just-created in-memory record — strip it here too.
    const { passwordHash: _passwordHash, ...safe } = created;

    this.mailService
      .sendOnboardingEmail({ name: dto.name, email: dto.email, password: dto.password, role: dto.role })
      .catch(() => undefined); // MailService already logs internally

    return safe;
  }

  private async assertEmailAvailable(email: string) {
    if (await this.users.existsByEmail(email)) {
      throw new ConflictAppException('EMAIL_ALREADY_REGISTERED', 'This email is already registered.');
    }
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

  /** Paginated + searchable — for the admin list UI. */
  async searchByAgency(agencyId: string, role: Role | undefined, filters: ListUsersFilters) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 200);
    const { data, total } = await this.users.searchByAgency(agencyId, role, filters);
    return { data, total, page, limit };
  }

  async update(id: string, agencyId: string, dto: UpdateUserDto) {
    await this.findByIdScopedOrThrow(id, agencyId);
    return this.users.update(id, { ...dto });
  }

  async updateSelf(userId: string, dto: UpdateSelfDto) {
    return this.users.update(userId, { ...dto });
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

  getUdharOutstandingSummary(agencyId: string) {
    return this.users.getUdharOutstandingSummary(agencyId);
  }

  /** Persists the caller-computed full session-slot state — the single-session policy (which slot(s) to touch/clear per role) is AuthService's business rule, not a user-domain concern. */
  setSessionTokens(userId: string, tokens: { web: string | null; app: string | null }) {
    return this.users.setSessionTokens(userId, tokens);
  }
}
