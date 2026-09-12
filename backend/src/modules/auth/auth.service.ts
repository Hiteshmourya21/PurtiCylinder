import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Connection } from 'mongoose';
import { UnauthorizedAppException } from '../../common/exceptions/app.exception';
import { UsersService } from '../users/users.service';
import { AgenciesService } from '../agencies/agencies.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { RegisterAgencyDto } from './dto/register-agency.dto';
import { LoginDto } from './dto/login.dto';
import { UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class AuthService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly agenciesService: AgenciesService,
    private readonly warehousesService: WarehousesService,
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

  async registerAgency(dto: RegisterAgencyDto) {
    const session = await this.connection.startSession();
    try {
      let result: ReturnType<typeof this.issueTokens> & { user: UserDocument };
      await session.withTransaction(async () => {
        const admin = await this.usersService.createAgencyAdmin(
          { name: dto.adminName, email: dto.adminEmail, password: dto.adminPassword, agencyId: null },
          session,
        );
        const agency = await this.agenciesService.createWithDefaultPlan(
          { name: dto.agencyName, ownerId: admin._id },
          session,
        );
        admin.agency = agency._id;
        await admin.save({ session });
        await this.warehousesService.create(
          agency._id.toString(),
          { name: 'Main Warehouse', isDefault: true },
          session,
        );

        result = { ...this.issueTokens(admin), user: admin };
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
    return this.issueTokens(user);
  }

  async me(userId: string) {
    return this.usersService.findByIdOrThrow(userId);
  }
}
