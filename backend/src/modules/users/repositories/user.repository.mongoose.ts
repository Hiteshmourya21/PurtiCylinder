import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { escapeRegex } from '../../../common/utils/regex.util';
import { addQuantities } from '../../../common/utils/quantity.util';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { Role } from '../../../common/enums/role.enum';
import { DELETED_USER_NAME } from '../../../common/utils/deleted-user.util';
import { PermissionOverrides } from '../permissions/personal-permissions';
import { User, UserDocument } from '../schemas/user.schema';
import { PiiCipher, looksLikeEmail, looksLikePhone } from '../../../common/crypto/pii-cipher';
import {
  CustomerCylinders,
  CreateAgencyAdminData,
  CreatePlatformAdminData,
  Contact,
  CreateTenantUserData,
  ImportedCustomerData,
  InventoryUpdate,
  ListUsersFilters,
  UserRecord,
  UserRecordWithPassword,
  UserRepository,
} from './user.repository';

@Injectable()
export class MongooseUserRepository implements UserRepository {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly idGenerator: IdGeneratorService,
    private readonly cipher: PiiCipher,
  ) {}

  // email/phone are encrypted at rest (user-pii.plugin.ts): exact lookups go
  // through their HMAC blind index, never the raw field.
  async existsByEmail(email: string): Promise<boolean> {
    return !!(await this.userModel.exists({ emailHash: this.cipher.blindIndex('email', email) }));
  }

  async createAgencyAdmin(data: CreateAgencyAdminData, ctx?: TransactionContext): Promise<UserRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.USER, data.agencyId, session);
    const [user] = await this.userModel.create(
      [
        {
          _id,
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: Role.ADMIN,
          agency: data.agencyId,
        },
      ],
      { session },
    );
    return user.toObject();
  }

  async createPlatformAdmin(data: CreatePlatformAdminData): Promise<UserRecord> {
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.USER);
    const [user] = await this.userModel.create([
      {
        _id,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: Role.PLATFORM_ADMIN,
        agency: null,
      },
    ]);
    return user.toObject();
  }

  async createTenantUser(data: CreateTenantUserData): Promise<UserRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.USER, data.agencyId);
    const created = await this.userModel.create({
      _id,
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      phone: data.phone,
      address: data.address,
      area: data.area ?? null,
      agency: data.agencyId,
      location: data.location ?? null,
      locationLocked: data.locationLocked ?? false,
      warehouse: data.warehouseId ?? null,
      managerPermissions: data.managerPermissions ?? {},
    });
    return created.toObject();
  }

  async createCustomers(
    agencyId: string,
    customers: ImportedCustomerData[],
    passwordHash: string,
    ctx: TransactionContext,
  ): Promise<string[]> {
    const ids = await this.idGenerator.generateIds(ENTITY_CODES.USER, agencyId, customers.length);
    const docs = customers.map(({ udharBalance, ...customer }, i) => ({
      ...customer,
      _id: ids[i],
      passwordHash,
      role: Role.CONSUMER,
      agency: agencyId,
      udharBalanceCache: udharBalance,
    }));
    // create(), never insertMany(): only save() encrypts the personal data.
    await this.userModel.create(docs, { session: unwrapSession(ctx), ordered: true });
    return ids;
  }

  async findTakenContacts(
    agencyId: string,
    contacts: Contact[],
  ): Promise<{ phones: Set<string>; emails: Set<string> }> {
    const byHash = (kind: 'phone' | 'email') =>
      new Map(
        contacts.flatMap((contact) => {
          const hash = this.cipher.blindIndex(kind, contact[kind]);
          return hash ? [[hash, contact[kind] as string] as const] : [];
        }),
      );
    const phones = byHash('phone');
    const emails = byHash('email');
    const [phoneHashes, emailHashes] = await Promise.all([
      this.userModel.distinct('phoneHash', {
        phoneHash: { $in: [...phones.keys()] },
        agency: agencyId,
        role: Role.CONSUMER,
        deletedAt: null,
      }),
      this.userModel.distinct('emailHash', { emailHash: { $in: [...emails.keys()] } }),
    ]);
    const given = (hashes: (string | null | undefined)[], values: Map<string, string>) =>
      new Set(hashes.flatMap((hash) => (hash && values.get(hash)) || []));
    return { phones: given(phoneHashes, phones), emails: given(emailHashes, emails) };
  }

  findByEmailWithPassword(email: string): Promise<UserRecordWithPassword | null> {
    return this.userModel
      .findOne({ emailHash: this.cipher.blindIndex('email', email) })
      .select('+passwordHash')
      .lean();
  }

  async findCustomersByPhoneWithPassword(phone: string): Promise<UserRecordWithPassword[]> {
    const phoneHash = this.cipher.blindIndex('phone', phone);
    // No digits at all: a null hash would match everyone without a phone.
    if (!phoneHash) return [];
    return this.userModel
      .find({ phoneHash, role: Role.CONSUMER, isActive: true, deletedAt: null })
      .select('+passwordHash')
      .limit(5)
      .lean();
  }

  findByIdWithPassword(id: string): Promise<UserRecordWithPassword | null> {
    return this.userModel.findById(id).select('+passwordHash').lean();
  }

  findById(id: string, ctx?: TransactionContext): Promise<UserRecord | null> {
    return this.userModel
      .findById(id)
      .session(unwrapSession(ctx) ?? null)
      .lean();
  }

  listByAgency(agencyId: string, role?: Role): Promise<UserRecord[]> {
    const filter: Record<string, unknown> = { agency: agencyId, deletedAt: null };
    if (role) filter.role = role;
    return this.userModel.find(filter).select('-passwordHash').lean();
  }

  countByRole(agencyId: string, role: Role): Promise<number> {
    return this.userModel.countDocuments({ agency: agencyId, role, deletedAt: null });
  }

  listActiveCustomersByIds(
    agencyId: string,
    ids: string[],
  ): Promise<Pick<UserRecord, '_id' | 'name' | 'phone'>[]> {
    return this.userModel
      .find({ _id: { $in: ids }, agency: agencyId, role: Role.CONSUMER, isActive: true, deletedAt: null })
      .select('name phone')
      .lean();
  }

  async searchByAgency(
    agencyId: string,
    role: Role | undefined,
    filters: ListUsersFilters,
  ): Promise<{ data: UserRecord[]; total: number }> {
    const filter: Record<string, unknown> = { agency: agencyId, deletedAt: null };
    if (role) filter.role = role;
    if (filters.isActive != null) filter.isActive = filters.isActive;
    if (filters.owesUdhar) filter.udharBalanceCache = { $gt: 0 };
    if (filters.search) {
      // Names are plaintext (register D-2) and keep partial matching;
      // phone/email are encrypted, so they only match a *full* value via
      // the blind index.
      const term = filters.search.trim();
      const or: Record<string, unknown>[] = [{ name: new RegExp(escapeRegex(term), 'i') }];
      if (looksLikePhone(term)) or.push({ phoneHash: this.cipher.blindIndex('phone', term) });
      if (looksLikeEmail(term)) or.push({ emailHash: this.cipher.blindIndex('email', term) });
      filter.$or = or;
    }

    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 200);
    const [data, total] = await Promise.all([
      this.userModel
        .find(filter)
        .select('-passwordHash')
        .sort(filters.owesUdhar ? { udharBalanceCache: -1, createdAt: -1 } : { createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.userModel.countDocuments(filter),
    ]);
    return { data, total };
  }

  async findCustomerIds(agencyId: string, search: string): Promise<string[]> {
    const or: Record<string, unknown>[] = [{ name: new RegExp(escapeRegex(search), 'i') }];
    if (looksLikePhone(search)) or.push({ phoneHash: this.cipher.blindIndex('phone', search) });
    const rows = await this.userModel
      .find({ agency: agencyId, role: Role.CONSUMER, $or: or })
      .select('_id')
      .lean();
    return rows.map((row) => row._id);
  }

  update(id: string, data: Record<string, unknown>): Promise<UserRecord | null> {
    return this.userModel.findByIdAndUpdate(id, data, { new: true }).select('-passwordHash').lean();
  }

  setPermissionOverrides(id: string, changes: PermissionOverrides): Promise<UserRecord | null> {
    const $set: Record<string, unknown> = {};
    const $unset: Record<string, ''> = {};
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) $unset[`permissionOverrides.${key}`] = '';
      else if (value !== undefined) $set[`permissionOverrides.${key}`] = value;
    }
    return this.userModel
      .findByIdAndUpdate(id, { $set, $unset }, { new: true })
      .select('-passwordHash')
      .lean();
  }

  updateLocation(id: string, location: { lat: number; lng: number }): Promise<UserRecord | null> {
    return this.userModel
      .findByIdAndUpdate(id, { currentLocation: { ...location, updatedAt: new Date() } }, { new: true })
      .lean();
  }

  setDestination(id: string, location: { lat: number; lng: number }): Promise<UserRecord | null> {
    return this.userModel.findByIdAndUpdate(id, { location }, { new: true }).lean();
  }

  setAvailability(id: string, isAvailable: boolean): Promise<UserRecord | null> {
    return this.userModel.findByIdAndUpdate(id, { isAvailable }, { new: true }).lean();
  }

  listAgentsWithLocation(agencyId: string): Promise<UserRecord[]> {
    return this.userModel
      .find({ agency: agencyId, role: Role.DELIVERY_AGENT, currentLocation: { $ne: null } })
      .select('-passwordHash')
      .lean();
  }

  async sumCustomerCylinders(agencyId: string, top: number): Promise<CustomerCylinders> {
    const toPairs = (field: string) => ({ $objectToArray: { $ifNull: [field, {}] } });
    const [result] = await this.userModel.aggregate<{
      byType: { _id: string; quantity: number }[];
      holders: { _id: string; name: string; held: { k: string; v: number }[] }[];
      count: { total: number }[];
    }>([
      { $match: { agency: agencyId, role: Role.CONSUMER } },
      {
        $project: {
          name: 1,
          held: { $concatArrays: [toPairs('$filledInventory'), toPairs('$emptyInventory')] },
        },
      },
      { $addFields: { total: { $sum: '$held.v' } } },
      { $match: { total: { $gt: 0 } } },
      {
        $facet: {
          byType: [{ $unwind: '$held' }, { $group: { _id: '$held.k', quantity: { $sum: '$held.v' } } }],
          holders: [{ $sort: { total: -1, _id: 1 } }, { $limit: top }],
          count: [{ $count: 'total' }],
        },
      },
    ]);
    return {
      byType: Object.fromEntries(result.byType.map((row) => [row._id, row.quantity])),
      holders: result.count[0]?.total ?? 0,
      top: result.holders.map(({ _id, name, held }) => ({
        _id,
        name,
        quantities: addQuantities(...held.map(({ k, v }) => ({ [k]: v }))),
      })),
    };
  }

  async setInventory(id: string, data: InventoryUpdate, ctx?: TransactionContext): Promise<UserRecord> {
    // Atomic $set of the caller-computed final map(s) — no need to load,
    // mutate, markModified, and save a live document when the destination
    // value is already fully known.
    const set: Record<string, unknown> = {};
    if (data.filledInventory) set.filledInventory = data.filledInventory;
    if (data.emptyInventory) set.emptyInventory = data.emptyInventory;
    if (data.faultyInventory) set.faultyInventory = data.faultyInventory;
    const user = await this.userModel
      .findByIdAndUpdate(id, { $set: set }, { new: true, session: unwrapSession(ctx) })
      .lean();
    if (!user) throw new Error(`User ${id} not found while persisting inventory`);
    return user;
  }

  async setUdharBalance(id: string, balance: number, ctx?: TransactionContext): Promise<UserRecord> {
    const user = await this.userModel
      .findByIdAndUpdate(id, { udharBalanceCache: balance }, { new: true, session: unwrapSession(ctx) })
      .lean();
    if (!user) throw new Error(`User ${id} not found while persisting udhar balance`);
    return user;
  }

  async getUdharOutstandingSummary(
    agencyId: string,
  ): Promise<{ totalOutstanding: number; customersWithBalance: number }> {
    const result = await this.userModel.aggregate([
      { $match: { agency: agencyId, udharBalanceCache: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$udharBalanceCache' }, customerCount: { $sum: 1 } } },
    ]);
    return {
      totalOutstanding: result[0]?.total ?? 0,
      customersWithBalance: result[0]?.customerCount ?? 0,
    };
  }

  async setSessionTokens(
    id: string,
    tokens: { web: string | null; app: string | null },
  ): Promise<UserRecord> {
    const user = await this.userModel.findByIdAndUpdate(id, { sessionTokens: tokens }, { new: true }).lean();
    if (!user) throw new Error(`User ${id} not found while persisting session tokens`);
    return user;
  }

  async setPasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.userModel.updateOne({ _id: id }, { passwordHash });
  }

  async erasePersonalData(id: string, passwordHash: string): Promise<void> {
    await this.userModel.updateOne(
      { _id: id },
      {
        $set: {
          name: DELETED_USER_NAME,
          // Unique and unusable (.invalid never resolves), so the person can
          // sign up again with their real address.
          email: `deleted-${id}@deleted.invalid`,
          phone: null,
          address: null,
          gstin: null,
          gstStateCode: null,
          area: null,
          location: null,
          currentLocation: null,
          deviceTokens: [],
          sessionTokens: { web: null, app: null },
          passwordHash,
          managerPermissions: {},
          isActive: false,
          isAvailable: false,
          deletedAt: new Date(),
        },
      },
    );
  }

  async addDeviceToken(id: string, token: string): Promise<void> {
    await this.userModel.updateOne({ _id: id }, { $addToSet: { deviceTokens: token } });
  }

  async getDeviceTokens(id: string): Promise<string[]> {
    const user = await this.userModel.findById(id).select('deviceTokens').lean();
    return user?.deviceTokens ?? [];
  }

  async removeDeviceTokens(id: string, tokens: string[]): Promise<void> {
    if (tokens.length === 0) return;
    await this.userModel.updateOne({ _id: id }, { $pullAll: { deviceTokens: tokens } });
  }
}
