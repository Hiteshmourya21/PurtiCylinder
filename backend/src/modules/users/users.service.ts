import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { ClientSession, Model } from 'mongoose';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { Role } from '../../common/enums/role.enum';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../common/identifiers/id-format.util';
import { User, UserDocument } from './schemas/user.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateSelfDto } from './dto/update-self.dto';

export interface ListUsersFilters {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  /** Always called with a real (already-allocated) agency id — see AuthService.provisionAgency. */
  async createAgencyAdmin(
    params: { name: string; email: string; password: string; agencyId: string },
    session?: ClientSession,
  ) {
    await this.assertEmailAvailable(params.email);
    const passwordHash = await bcrypt.hash(params.password, 10);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.USER, params.agencyId, session);
    const [user] = await this.userModel.create(
      [{ _id, name: params.name, email: params.email, passwordHash, role: Role.ADMIN, agency: params.agencyId }],
      { session },
    );
    return user;
  }

  /** The utility portal's one platform-operator role — never agency-scoped. */
  async createPlatformAdmin(params: { name: string; email: string; password: string }) {
    await this.assertEmailAvailable(params.email);
    const passwordHash = await bcrypt.hash(params.password, 10);
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.USER);
    const [user] = await this.userModel.create([
      { _id, name: params.name, email: params.email, passwordHash, role: Role.PLATFORM_ADMIN, agency: null },
    ]);
    return user;
  }

  async createTenantUser(agencyId: string, dto: CreateUserDto) {
    await this.assertEmailAvailable(dto.email);
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.USER, agencyId);
    const created = await this.userModel.create({
      _id,
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role,
      phone: dto.phone,
      address: dto.address,
      agency: agencyId,
    });
    // `select: false` on passwordHash only guards future queries, not the
    // in-memory document `.create()` just returned — must strip it here too.
    const { passwordHash: _passwordHash, ...safe } = created.toObject();
    return safe;
  }

  private async assertEmailAvailable(email: string) {
    const existing = await this.userModel.exists({ email: email.toLowerCase() });
    if (existing)
      throw new ConflictAppException('EMAIL_ALREADY_REGISTERED', 'This email is already registered.');
  }

  findByEmailWithPassword(email: string) {
    return this.userModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  }

  async findByIdOrThrow(id: string) {
    const user = await this.userModel.findById(id).lean();
    if (!user) throw new NotFoundAppException('USER_NOT_FOUND', 'User not found.');
    return user;
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const user = await this.findByIdOrThrow(id);
    assertSameAgency(user.agency, agencyId, 'USER_NOT_IN_AGENCY');
    return user;
  }

  /** Plain array, no pagination — for internal callers (notifications fan-out, etc.) that need "all of them". */
  listByAgency(agencyId: string, role?: Role) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (role) filter.role = role;
    return this.userModel.find(filter).select('-passwordHash').lean();
  }

  /** Paginated + searchable — for the admin list UI. */
  async searchByAgency(agencyId: string, role: Role | undefined, filters: ListUsersFilters) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (role) filter.role = role;
    if (filters.isActive != null) filter.isActive = filters.isActive;
    if (filters.search) {
      const re = new RegExp(filters.search.trim(), 'i');
      filter.$or = [{ name: re }, { phone: re }, { email: re }];
    }

    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 200);
    const [data, total] = await Promise.all([
      this.userModel
        .find(filter)
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.userModel.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  async update(id: string, agencyId: string, dto: UpdateUserDto) {
    await this.findByIdScopedOrThrow(id, agencyId);
    const update: Record<string, unknown> = { ...dto };
    const user = await this.userModel.findByIdAndUpdate(id, update, { new: true }).select('-passwordHash');
    return user;
  }

  async updateSelf(userId: string, dto: UpdateSelfDto) {
    const user = await this.userModel.findByIdAndUpdate(userId, { ...dto }, { new: true }).select('-passwordHash');
    return user;
  }

  async updateOwnLocation(userId: string, location: { lat: number; lng: number }) {
    return this.userModel.findByIdAndUpdate(
      userId,
      { currentLocation: { ...location, updatedAt: new Date() } },
      { new: true },
    );
  }

  async setOwnDestination(userId: string, location: { lat: number; lng: number }) {
    return this.userModel.findByIdAndUpdate(userId, { location }, { new: true });
  }

  async setAvailability(userId: string, isAvailable: boolean) {
    return this.userModel.findByIdAndUpdate(userId, { isAvailable }, { new: true });
  }

  /** Delivery agents currently sharing a location — for the admin live-tracking view. */
  listAgentsWithLocation(agencyId: string) {
    return this.userModel
      .find({ agency: agencyId, role: Role.DELIVERY_AGENT, currentLocation: { $ne: null } })
      .select('-passwordHash')
      .lean();
  }

  getModel() {
    return this.userModel;
  }
}
