import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { ClientSession, Connection } from 'mongoose';
import { UnauthorizedAppException } from '../../common/exceptions/app.exception';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { UsersService } from '../users/users.service';
import { AgenciesService } from '../agencies/agencies.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { RegisterAgencyDto } from './dto/register-agency.dto';
import { CreateAgencyForPlatformDto } from './dto/create-agency-for-platform.dto';
import { LoginDto } from './dto/login.dto';
import { UserRecord } from '../users/repositories/user.repository';
import { AgencyRecord } from '../agencies/repositories/agency.repository';
import { MongooseTransactionContext } from '../../common/persistence/mongoose/mongoose-transaction-context';

@Injectable()
export class AuthService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly agenciesService: AgenciesService,
    private readonly warehousesService: WarehousesService,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  private issueTokens(user: { _id: unknown; role: string }) {
    const payload = { sub: user._id!.toString() };
    return {
      accessToken: this.jwtService.sign(payload, {
        secret: this.configService.get('jwt.accessSecret'),
        expiresIn: this.configService.get('jwt.accessExpiresIn'),
      }),
      refreshToken: this.jwtService.sign(payload, {
        secret: this.configService.get('jwt.refreshSecret'),
        expiresIn: this.configService.get('jwt.refreshExpiresIn'),
      }),
    };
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
    session: ClientSession,
    customAgencyId?: string | null,
  ) {
    const agencyId = await this.idGenerator.generateAgencyId(customAgencyId, session);
    const ctx = new MongooseTransactionContext(session);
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
    const session = await this.connection.startSession();
    try {
      let result: ReturnType<typeof this.issueTokens> & { user: UserRecord };
      await session.withTransaction(async () => {
        const { admin } = await this.provisionAgency(dto, session);
        result = { ...this.issueTokens(admin), user: admin };
      });
      return result!;
    } finally {
      await session.endSession();
    }
  }

  /** Platform-operator-initiated agency creation (utility portal) — no tokens issued, no impersonation. */
  async createAgencyForPlatform(dto: CreateAgencyForPlatformDto) {
    const session = await this.connection.startSession();
    try {
      let result: { agency: AgencyRecord; admin: UserRecord };
      await session.withTransaction(async () => {
        result = await this.provisionAgency(dto, session, dto.customId);
      });
      return result!;
    } finally {
      await session.endSession();
    }
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    if (!user || !user.isActive) {
      throw new UnauthorizedAppException('AUTH_INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    if (user.agency && (await this.agenciesService.isSuspended(user.agency.toString()))) {
      throw new UnauthorizedAppException('AGENCY_SUSPENDED', 'This agency has been suspended. Contact support.');
    }
    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedAppException('AUTH_INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    return { ...this.issueTokens(user), user };
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string };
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
      throw new UnauthorizedAppException('AGENCY_SUSPENDED', 'This agency has been suspended. Contact support.');
    }
    return this.issueTokens(user);
  }

  async me(userId: string) {
    return this.usersService.findByIdOrThrow(userId);
  }
}
