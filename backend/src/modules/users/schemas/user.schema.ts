import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { Role } from '../../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import { PermissionOverrides } from '../permissions/personal-permissions';
import { userPiiPlugin } from './user-pii.plugin';

export type UserDocument = HydratedDocument<User>;

export interface ManagerPermissionSetting {
  enabled: boolean;
  requiresApproval: boolean;
}

export interface LegalConsent {
  version: string;
  locale: 'en' | 'hi';
  acceptedAt: Date;
}

// Keyed by ManagerPermissionKey, but stored as a plain Object (not a
// Mongoose Map, not per-key @Prop() fields) — same reasoning as
// cylinderPrices/filledInventory below: a fixed-but-app-level-known key set
// that reads through a `?? { enabled: false, requiresApproval: false }`
// fallback (see UsersService.assertManagerAllowed), never relies on the
// schema itself to guarantee every key exists. `requiresApproval` is inert
// until the Increment 2 approval workflow ships — a manager with it on
// behaves identically to one without, for now.
export type ManagerPermissions = Partial<Record<ManagerPermissionKey, ManagerPermissionSetting>>;

// minimize: false — Mongoose strips any key whose value is an empty plain
// object ({}) before saving by default ("minimization"). filledInventory/
// emptyInventory/cylinderPrices start out genuinely empty for a brand-new
// user, so without this they'd get silently dropped from the very first
// save and come back as `undefined` (not `{}`) on every later read —
// crashing the first bit of code that does `user.filledInventory[type]`.
@Schema({ timestamps: true, minimize: false })
export class User {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId — see backend.md's "Human-Readable String IDs".
  @Prop({ type: String })
  _id: string;

  @Prop({ required: true, trim: true })
  name: string;

  // PII (DPDP): email, phone, address, location and currentLocation are
  // stored encrypted (`enc:v1:...`) by user-pii.plugin.ts and are plaintext
  // everywhere above the Mongoose layer. No lowercase/trim/unique here: a
  // setter would corrupt the ciphertext, and ciphertext is randomised, so
  // normalisation happens in the plugin and uniqueness lives on emailHash.
  @Prop({ type: String, required: true })
  email: string;

  // HMAC blind indexes (PiiCipher.blindIndex) for exact-match lookup on the
  // encrypted fields. Never returned to callers (select: false + stripped by
  // the plugin). Sparse: a not-yet-backfilled legacy doc simply has none.
  @Prop({ type: String, unique: true, sparse: true, select: false })
  emailHash?: string;

  @Prop({ type: String, index: true, sparse: true, select: false })
  phoneHash?: string | null;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop()
  phone?: string;

  @Prop()
  address?: string;

  // Free-text area/zone label (e.g. "Sector 12"), admin-entered, consumer
  // role only — powers Delivery Pro's area-wise performance breakdown.
  // Deliberately not a curated list/collection (Delivery Pro's own P1
  // scope-cut note); a later structured-list layer could sit on top of this
  // same string field without changing the aggregation that reads it.
  // Explicit `type: String` — a union including `null` needs it (see
  // backend.md §12 item 6).
  @Prop({ type: String, default: null })
  area: string | null;

  @Prop({ enum: Role, required: true })
  role: Role;

  // null only for PLATFORM_ADMIN (the utility-portal operator role).
  @Prop({ type: SchemaTypes.String, ref: 'Agency', index: true, default: null })
  agency: string | null;

  // Per-customer price override by cylinder type; falls back to the agency's
  // config.defaultCylinderPrices when a type has no entry here.
  //
  // Plain Object, not Mongoose Map — cylinder type keys are decimals like
  // "14.2" (the standard Indian domestic LPG size), and Mongoose's Map type
  // hard-rejects any key containing "." (a client-side library restriction,
  // not a MongoDB one). Every cylinder-quantity field in this codebase uses
  // plain objects for the same reason — see warehouse/order/ledger schemas.
  @Prop({ type: Object, default: () => ({}) })
  cylinderPrices: Record<string, number>;

  // Per-customer udhar (credit) ceiling. Falls back to the agency's
  // config.defaultUdharLimit when unset. The running balance is NOT stored
  // here — it is derived from LedgerModule (source of truth = the ledger),
  // with `udharBalanceCache` kept in sync for fast reads.
  @Prop({ type: Number, default: null })
  udharLimit: number | null;

  @Prop({ default: 0 })
  udharBalanceCache: number;

  // Physical stock currently held by this user — a delivery agent's truck, or
  // a consumer's home stock. Not used for admin/warehouse stock any more
  // (that lives on Warehouse now).
  @Prop({ type: Object, default: () => ({}) })
  filledInventory: Record<string, number>;

  @Prop({ type: Object, default: () => ({}) })
  emptyInventory: Record<string, number>;

  // An agent's truck only: faulty cylinders taken back from customers.
  @Prop({ type: Object, default: () => ({}) })
  faultyInventory: Record<string, number>;

  @Prop({ enum: ['en', 'hi'], default: 'en' })
  locale: 'en' | 'hi';

  @Prop({ default: true })
  isActive: boolean;

  // Consumer's delivery destination coordinates — optional, set once (e.g.
  // captured via browser geolocation on first order, or entered by admin).
  // Used only for the delivery-agent "nearby order" distance calculation;
  // no history, just the current value.
  @Prop({ type: Object, default: null })
  location: { lat: number; lng: number } | null;

  // Delivery agent's current/last-known location, overwritten in place on
  // every update — deliberately NOT a history collection (see backend.md
  // §14 storage-efficiency notes). Only meaningful while the agent has an
  // active delivery; the frontend treats a stale `updatedAt` as "offline".
  @Prop({ type: Object, default: null })
  currentLocation: { lat: number; lng: number; updatedAt: Date } | null;

  // Delivery agent self-toggle — excluded from "nearby order" suggestions
  // and from admin's "active agents" view when off.
  @Prop({ default: true })
  isAvailable: boolean;

  // Single-session enforcement (admin: one web + one app slot, independently;
  // delivery agent: one slot total, on whichever platform they last logged
  // into — see AuthService.login/refresh/logout). Ignored for consumer and
  // platform_admin, who have no session restriction. Each value is an opaque
  // session id embedded in that platform's refresh token; a refresh whose
  // token doesn't match the stored value for its slot is rejected.
  @Prop({ type: Object, default: () => ({ web: null, app: null }) })
  sessionTokens: { web: string | null; app: string | null };

  // FCM registration tokens for the Android shell — a plain set, not a
  // single value, since one account can be logged into multiple devices.
  // Populated by the web app once it receives a token from the native
  // shell over the bridge (App/src/push/registerPush.ts); never touched by
  // native directly, same "web app owns the API calls" principle as
  // everything else in the shell architecture.
  @Prop({ type: [String], default: () => [] })
  deviceTokens: string[];

  // Managing Pro — only meaningful for a delivery agent; null means "no
  // shift assigned", in which case AttendanceService never classifies a
  // clock-in as late (there's nothing to compare against).
  @Prop({ type: SchemaTypes.String, ref: 'Shift', default: null })
  shift: string | null;

  // Warehouse-manager role — which Warehouse this manager is scoped to.
  // Null for every other role. Explicit `type` — see backend.md §12 item 6.
  @Prop({ type: SchemaTypes.String, ref: 'Warehouse', default: null })
  warehouse: string | null;

  // Consumer-only: when true, PATCH /users/me rejects a location change —
  // set by an admin who's confirmed the customer's real delivery location
  // and wants it to stop drifting from customer self-edits (see
  // UsersService.updateSelf). Meaningless for any other role.
  @Prop({ default: false })
  locationLocked: boolean;

  // Consumer-only — a business customer's GST number, printed on their tax
  // invoices. PII: for a sole owner it contains their PAN. Encrypted like phone.
  @Prop({ type: String, default: null })
  gstin?: string | null;

  // Consumer-only — GST state their cylinders are delivered in. Null: the agency's own.
  @Prop({ type: String, default: null })
  gstStateCode?: string | null;

  // Warehouse-manager role only — see manager-permission.enum.ts. Admin-set,
  // editable at any time; the ~13 gated service methods each check this via
  // UsersService.assertManagerAllowed before doing anything, never rely on
  // the route-level @Roles(...) guard alone.
  @Prop({ type: Object, default: () => ({}) })
  managerPermissions: ManagerPermissions;

  // Agent and customer only: rules that differ from the agency's settings for
  // this one person. Read it only through resolvePermissions.
  @Prop({ type: Object, default: () => ({}) })
  permissionOverrides?: PermissionOverrides;

  // When this person agreed to the terms and privacy policy, which version,
  // and in which language they read it. Someone else creates most accounts, so
  // each person is asked at their own first sign-in. Only they can set it.
  @Prop({ type: Object, default: null })
  legalConsent: LegalConsent | null;

  // Set when the person's data was erased (account-deletion module). The row
  // stays so old orders and khata still point at something; it can never be
  // edited, listed or signed in to again.
  @Prop({ type: Date, default: null })
  deletedAt: Date | null;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.plugin(userPiiPlugin);
