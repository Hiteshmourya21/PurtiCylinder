import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { UnauthorizedAppException } from '../../common/exceptions/app.exception';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { TransactionContext, UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { Role } from '../../common/enums/role.enum';
import { UsersService } from '../users/users.service';
import { AgenciesService } from '../agencies/agencies.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { MailService } from '../../common/mail/mail.service';
import { RegisterAgencyDto } from './dto/register-agency.dto';
import { CreateAgencyForPlatformDto } from './dto/create-agency-for-platform.dto';
import { LoginDto } from './dto/login.dto';
import { UserRecord } from '../users/repositories/user.repository';
import { AgencyRecord } from '../agencies/repositories/agency.repository';
import { unwrapSession } from '../../common/persistence/mongoose/mongoose-transaction-context';

type Platform = 'web' | 'app';

// Roles the single-session rule applies to — see login()/refresh()/logout().
// Consumer and platform_admin have no session restriction.
const SESSION_RESTRICTED_ROLES: Role[] = [Role.ADMIN, Role.DELIVERY_AGENT, Role.MANAGER];
// Single slot total (web OR app, not both) — same restriction as delivery
// agent, per explicit product decision for the manager role. Admin keeps
// independent web+app slots (see claimSession below).
const SINGLE_SLOT_ROLES: Role[] = [Role.DELIVERY_AGENT, Role.MANAGER];

interface RefreshTokenPayload {
  sub: string;
  sessionId?: string;
  platform?: Platform;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly agenciesService: AgenciesService,
    private readonly warehousesService: WarehousesService,
    private readonly mailService: MailService,
    private readonly idGenerator: IdGeneratorService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Refresh-token payload only carries session info when the role is session-restricted — access tokens never carry it (validated only at refresh time, not on every request). */
  private issueTokens(
    user: { _id: unknown; role: string },
    session?: { sessionId: string; platform: Platform },
  ) {
    const accessPayload = { sub: user._id!.toString() };
    const refreshPayload = session ? { ...accessPayload, ...session } : accessPayload;
    return {
      accessToken: this.jwtService.sign(accessPayload, {
        secret: this.configService.get('jwt.accessSecret'),
        expiresIn: this.configService.get('jwt.accessExpiresIn'),
      }),
      refreshToken: this.jwtService.sign(refreshPayload, {
        secret: this.configService.get('jwt.refreshSecret'),
        expiresIn: this.configService.get('jwt.refreshExpiresIn'),
      }),
    };
  }

  /**
   * Single-session enforcement: admin gets one web slot + one app slot,
   * independent of each other; delivery agent and manager get exactly one
   * slot total, on whichever platform they most recently logged into
   * (logging in on the other platform ends the first). Returns the new
   * session info to embed in the refresh token, or undefined for roles with
   * no restriction.
   */
  private async claimSession(user: UserRecord, platform: Platform) {
    if (!SESSION_RESTRICTED_ROLES.includes(user.role)) return undefined;
    const sessionId = randomUUID();
    const current = user.sessionTokens ?? { web: null, app: null };
    const next = SINGLE_SLOT_ROLES.includes(user.role)
      ? { web: null, app: null, [platform]: sessionId } // single slot total
      : { ...current, [platform]: sessionId }; // admin: independent slots
    await this.usersService.setSessionTokens(user._id, next);
    return { sessionId, platform };
  }

  /**
   * Shared transactional core for both self-serve signup and platform-initiated
   * agency creation. Allocates the agency's own ID (its ID-prefix) up front,
   * before either document exists — this lets the admin user be created with
   * the right `agency`/id in one shot, instead of the old
   * create-admin-with-no-agency-then-patch-it-in dance that Mongo's own
   * auto-ObjectId ordering used to force.
   */
  private async provisionAgency(
    dto: RegisterAgencyDto,
    ctx: TransactionContext,
    customAgencyId?: string | null,
  ) {
    const agencyId = await this.idGenerator.generateAgencyId(customAgencyId, unwrapSession(ctx));
    const admin = await this.usersService.createAgencyAdmin(
      { name: dto.adminName, email: dto.adminEmail, password: dto.adminPassword, agencyId },
      ctx,
    );
    const agency = await this.agenciesService.createWithDefaultPlan(
      { _id: agencyId, name: dto.agencyName, ownerId: admin._id },
      ctx,
    );
    await this.warehousesService.create(agencyId, { name: 'Main Warehouse', isDefault: true }, ctx);
    return { agency, admin };
  }

  async registerAgency(dto: RegisterAgencyDto) {
    const result = await this.unitOfWork.runInTransaction(async (ctx) => {
      const { admin } = await this.provisionAgency(dto, ctx);
      return { ...this.issueTokens(admin), user: admin };
    });
    // Sent only after the transaction has durably committed — never from
    // inside provisionAgency itself, so a later step failing and rolling
    // back can't still result in a "welcome" email for an account that
    // doesn't exist.
    this.sendAgencyAdminOnboardingEmail(dto);
    return result;
  }

  /** Platform-operator-initiated agency creation (utility portal) — no tokens issued, no impersonation. */
  async createAgencyForPlatform(dto: CreateAgencyForPlatformDto) {
    const result = await this.unitOfWork.runInTransaction((ctx) =>
      this.provisionAgency(dto, ctx, dto.customId),
    );
    this.sendAgencyAdminOnboardingEmail(dto);
    return result;
  }

  private sendAgencyAdminOnboardingEmail(dto: RegisterAgencyDto): void {
    this.mailService
      .sendOnboardingEmail({
        name: dto.adminName,
        email: dto.adminEmail,
        password: dto.adminPassword,
        role: Role.ADMIN,
        agencyName: dto.agencyName,
      })
      .catch(() => undefined); // MailService already logs internally; never let this reject unhandled
  }

  async login(dto: LoginDto) {
    const user = await this.findByCredentials(dto);
    if (!user) {
      throw new UnauthorizedAppException('AUTH_INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    if (user.agency && (await this.agenciesService.isSuspended(user.agency.toString()))) {
      throw new UnauthorizedAppException(
        'AGENCY_SUSPENDED',
        'This agency has been suspended. Contact support.',
      );
    }
    const session = await this.claimSession(user, dto.platform ?? 'web');
    return { ...this.issueTokens(user, session), user };
  }

  private async findByCredentials({ email, phone, password }: LoginDto) {
    if (!phone) {
      const user = await this.usersService.findByEmailWithPassword(email!);
      return user?.isActive && (await bcrypt.compare(password, user.passwordHash)) ? user : null;
    }
    // The same person can be a customer of more than one agency, so the
    // password decides. Two matches would be a guess: nobody is signed in.
    const customers = await this.usersService.findCustomersByPhoneWithPassword(phone);
    const matches = await Promise.all(customers.map((user) => bcrypt.compare(password, user.passwordHash)));
    const signedIn = customers.filter((_, i) => matches[i]);
    return signedIn.length === 1 ? signedIn[0] : null;
  }

  async refresh(refreshToken: string) {
    let payload: RefreshTokenPayload;
    try {
      payload = this.jwtService.verify(refreshToken, { secret: this.configService.get('jwt.refreshSecret') });
    } catch {
      throw new UnauthorizedAppException('AUTH_INVALID_REFRESH_TOKEN', 'Please log in again.');
    }
    const user = await this.usersService.findByIdOrThrow(payload.sub).catch(() => null);
    if (!user || !user.isActive) {
      throw new UnauthorizedAppException('AUTH_INVALID_REFRESH_TOKEN', 'Please log in again.');
    }
    if (user.agency && (await this.agenciesService.isSuspended(user.agency.toString()))) {
      throw new UnauthorizedAppException(
        'AGENCY_SUSPENDED',
        'This agency has been suspended. Contact support.',
      );
    }
    // A refresh token issued before the single-session feature shipped has no
    // sessionId — treated as still valid so this doesn't force-logout every
    // currently-logged-in admin/agent the moment it deploys; enforcement only
    // starts applying from each user's next fresh login onward.
    let session: { sessionId: string; platform: Platform } | undefined;
    if (payload.sessionId && payload.platform && SESSION_RESTRICTED_ROLES.includes(user.role)) {
      const current = (user.sessionTokens ?? { web: null, app: null })[payload.platform];
      if (current !== payload.sessionId) {
        throw new UnauthorizedAppException(
          'SESSION_INVALIDATED',
          'You have been logged out because this account signed in elsewhere.',
        );
      }
      // Re-affirm the same session id — only login() mints a new one, so a
      // refresh never needs to touch the database.
      session = { sessionId: payload.sessionId, platform: payload.platform };
    }
    return this.issueTokens(user, session);
  }

  /** Clears one session slot server-side — a no-op for roles with no session restriction. */
  async logout(userId: string, platform: Platform = 'web') {
    const user = await this.usersService.findByIdOrThrow(userId);
    if (!SESSION_RESTRICTED_ROLES.includes(user.role)) return;
    const current = user.sessionTokens ?? { web: null, app: null };
    await this.usersService.setSessionTokens(userId, { ...current, [platform]: null });
  }

  async me(userId: string) {
    return this.usersService.findByIdOrThrow(userId);
  }
}
