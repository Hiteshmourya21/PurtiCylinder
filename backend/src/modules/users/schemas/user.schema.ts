import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Role } from '../../../common/enums/role.enum';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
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
  @Prop({ type: Types.ObjectId, ref: 'Agency', index: true, default: null })
  agency: Types.ObjectId | null;

  // Per-customer price override by cylinder type; falls back to the agency's
  // config.defaultCylinderPrices when a type has no entry here.
  @Prop({ type: Map, of: Number, default: {} })
  cylinderPrices: Map<string, number>;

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
  @Prop({ type: Map, of: Number, default: {} })
  filledInventory: Map<string, number>;

  @Prop({ type: Map, of: Number, default: {} })
  emptyInventory: Map<string, number>;

  @Prop({ enum: ['en', 'hi'], default: 'en' })
  locale: 'en' | 'hi';

  @Prop({ default: true })
  isActive: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);
