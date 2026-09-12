import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { ClientSession, Model, Types } from 'mongoose';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { Role } from '../../common/enums/role.enum';
import { User, UserDocument } from './schemas/user.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {}

  async createAgencyAdmin(
    params: { name: string; email: string; password: string; agencyId: Types.ObjectId | string | null },
    session?: ClientSession,
  ) {
    await this.assertEmailAvailable(params.email);
    const passwordHash = await bcrypt.hash(params.password, 10);
    const [user] = await this.userModel.create(
      [{ name: params.name, email: params.email, passwordHash, role: Role.ADMIN, agency: params.agencyId }],
      { session },
    );
    return user;
  }

  async createTenantUser(agencyId: string, dto: CreateUserDto) {
    await this.assertEmailAvailable(dto.email);
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.userModel.create({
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

  listByAgency(agencyId: string, role?: Role) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (role) filter.role = role;
    return this.userModel.find(filter).select('-passwordHash').lean();
  }

  async update(id: string, agencyId: string, dto: UpdateUserDto) {
    await this.findByIdScopedOrThrow(id, agencyId);
    const update: Record<string, unknown> = { ...dto };
    const user = await this.userModel.findByIdAndUpdate(id, update, { new: true }).select('-passwordHash');
    return user;
  }

  getModel() {
    return this.userModel;
  }
}
