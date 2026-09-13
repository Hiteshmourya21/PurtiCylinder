import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { Role } from '../../../common/enums/role.enum';

export type UserDocument = HydratedDocument<User>;

// minimize: false — Mongoose strips any key whose value is an empty plain
// object ({}) before saving by default ("minimization"). filledInventory/
// emptyInventory/cylinderPrices start out genuinely empty for a brand-new
// user, so without this they'd get silently dropped from the very first
// save and come back as `undefined` (not `{}`) on every later read —
// crashing the first bit of code that does `user.filledInventory[type]`.
@Schema({ timestamps: true, minimize: false })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop()
  phone?: string;

  @Prop()
  address?: string;

  @Prop({ enum: Role, required: true })
  role: Role;

  // null only for PLATFORM_ADMIN (the utility-portal operator role).
  //
  // `type: SchemaTypes.ObjectId` (the schema-type descriptor), NOT
  // `Types.ObjectId` (the ID-value class used to construct ids) — passing
  // the latter here is a classic Mongoose mistake that silently degrades
  // the field to Mixed (no casting on read or write) instead of ObjectId.
  // Every ref field in this codebase follows this same convention.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Agency', index: true, default: null })
  agency: Types.ObjectId | null;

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
}

export const UserSchema = SchemaFactory.createForClass(User);
