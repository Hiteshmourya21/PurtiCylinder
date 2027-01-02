import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { Role } from '../../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import { PermissionOverrides } from '../permissions/personal-permissions';
import { ManagerPermissionSetting, User } from '../schemas/user.schema';

export type UserRecord = User & { _id: string; createdAt?: Date; updatedAt?: Date };
export type UserRecordWithPassword = UserRecord & { passwordHash: string };

export interface CreateAgencyAdminData {
  name: string;
  email: string;
  passwordHash: string;
  agencyId: string;
}

export interface CreatePlatformAdminData {
  name: string;
  email: string;
  passwordHash: string;
}

export interface CreateTenantUserData {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  phone?: string;
  address?: string;
  area?: string;
  agencyId: string;
  // Consumer's delivery destination, settable at creation time (admin
  // picking it on a map for the customer) rather than only after the fact
  // via PATCH — see UpdateUserDto.location for the same field post-create.
  location?: { lat: number; lng: number };
  locationLocked?: boolean;
  warehouseId?: string;
  managerPermissions?: Partial<Record<ManagerPermissionKey, ManagerPermissionSetting>>;
}

/** A customer from an imported list. `email` may be a placeholder. */
export interface ImportedCustomerData {
  name: string;
  phone: string;
  email: string;
  address?: string;
  area?: string;
  udharBalance: number;
}

export interface Contact {
  phone: string;
  email: string | null;
}

export interface ListUsersFilters {
  search?: string;
  isActive?: boolean;
  /** Only people with an udhar balance, highest first. */
  owesUdhar?: boolean;
  page?: number;
  limit?: number;
}

export interface InventoryUpdate {
  filledInventory?: Record<string, number>;
  emptyInventory?: Record<string, number>;
  faultyInventory?: Record<string, number>;
}

// Bespoke to what the app actually needs — not a generic CRUD box. Every
// method here is the DB-agnostic replacement for a direct Mongoose call that
// used to live in UsersService (or, for inventory/session-aware reads, in
// OrdersService via the now-removed UsersService.getModel() escape hatch).
export interface CustomerCylinders {
  byType: Record<string, number>;
  holders: number;
  top: { _id: string; name: string; quantities: Record<string, number> }[];
}

export interface UserRepository {
  existsByEmail(email: string): Promise<boolean>;
  /** Generates its own _id internally (agency-scoped) — callers never see or supply one. */
  createAgencyAdmin(data: CreateAgencyAdminData, ctx?: TransactionContext): Promise<UserRecord>;
  /** Generates its own _id internally (platform-scoped). */
  createPlatformAdmin(data: CreatePlatformAdminData): Promise<UserRecord>;
  /** Generates its own _id internally (agency-scoped). */
  createTenantUser(data: CreateTenantUserData): Promise<UserRecord>;
  /** Generates the ids and returns them in the order of `customers`. */
  createCustomers(
    agencyId: string,
    customers: ImportedCustomerData[],
    passwordHash: string,
    ctx: TransactionContext,
  ): Promise<string[]>;
  /** Phones used by this agency's customers, and emails used by anyone (an email is one login). As given. */
  findTakenContacts(
    agencyId: string,
    contacts: Contact[],
  ): Promise<{ phones: Set<string>; emails: Set<string> }>;
  findByEmailWithPassword(email: string): Promise<UserRecordWithPassword | null>;
  /** Active customers of any agency with this phone; at most five. */
  findCustomersByPhoneWithPassword(phone: string): Promise<UserRecordWithPassword[]>;
  findByIdWithPassword(id: string): Promise<UserRecordWithPassword | null>;
  findById(id: string, ctx?: TransactionContext): Promise<UserRecord | null>;
  /** Plain array, no pagination — internal callers (notification fan-out, etc.) that need "all of them". Like every list and count here, it skips deleted accounts. */
  listByAgency(agencyId: string, role?: Role): Promise<UserRecord[]>;
  /** Only those of this agency that are active customers and not deleted. Name and phone only. */
  listActiveCustomersByIds(
    agencyId: string,
    ids: string[],
  ): Promise<Pick<UserRecord, '_id' | 'name' | 'phone'>[]>;
  /** Active and inactive: what the plan's agent and customer limits count. */
  countByRole(agencyId: string, role: Role): Promise<number>;
  searchByAgency(
    agencyId: string,
    role: Role | undefined,
    filters: ListUsersFilters,
  ): Promise<{ data: UserRecord[]; total: number }>;
  /** Part of a name, or a whole phone number. Removed customers too: their orders stay. */
  findCustomerIds(agencyId: string, search: string): Promise<string[]>;
  update(id: string, data: Record<string, unknown>): Promise<UserRecord | null>;
  /** Only the given ones change. Null removes one. */
  setPermissionOverrides(id: string, changes: PermissionOverrides): Promise<UserRecord | null>;
  updateLocation(id: string, location: { lat: number; lng: number }): Promise<UserRecord | null>;
  setDestination(id: string, location: { lat: number; lng: number }): Promise<UserRecord | null>;
  setAvailability(id: string, isAvailable: boolean): Promise<UserRecord | null>;
  listAgentsWithLocation(agencyId: string): Promise<UserRecord[]>;
  /** Persists the full updated inventory map(s) — caller computes the new values and any business-rule checks first. */
  /** Cylinders customers hold, by size, and who holds the most. */
  sumCustomerCylinders(agencyId: string, top: number): Promise<CustomerCylinders>;
  setInventory(id: string, data: InventoryUpdate, ctx?: TransactionContext): Promise<UserRecord>;
  /** Persists the caller-computed new udhar balance — caller (LedgerService) owns the balance math and limit checks. */
  setUdharBalance(id: string, balance: number, ctx?: TransactionContext): Promise<UserRecord>;
  /** Platform-wide (per-agency) "amount to receive" figure — sums udharBalanceCache across the agency's users. */
  getUdharOutstandingSummary(
    agencyId: string,
  ): Promise<{ totalOutstanding: number; customersWithBalance: number }>;
  /** Persists the caller-computed full { web, app } session-slot state — caller (AuthService) owns which slot(s) to touch/clear. */
  setSessionTokens(id: string, tokens: { web: string | null; app: string | null }): Promise<UserRecord>;
  /** Caller (UsersService.changePassword) has already verified the current password and hashed the new one. */
  setPasswordHash(id: string, passwordHash: string): Promise<void>;
  /** Replaces everything that identifies the person and blocks sign-in. The row and its figures stay. */
  erasePersonalData(id: string, passwordHash: string): Promise<void>;
  /** Idempotent — adds only if not already present. */
  addDeviceToken(id: string, token: string): Promise<void>;
  /** Only what PushService needs to send — no ctx, this is never called mid-transaction. */
  getDeviceTokens(id: string): Promise<string[]>;
  /** Prunes tokens FCM reported as dead (uninstalled app, expired registration). */
  removeDeviceTokens(id: string, tokens: string[]): Promise<void>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
