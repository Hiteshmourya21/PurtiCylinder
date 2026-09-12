import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AgencyDocument = HydratedDocument<Agency>;

// Per-agency configurable business rules — replaces the old backend's
// hardcoded cylinder-type/pricing-formula constants so onboarding a new
// agency never requires a code change.
export class AgencyConfig {
  @Prop({ type: [String], default: ['14.2'] })
  cylinderTypes: string[]; // sizes in kg, as strings (used as Map keys everywhere)

  @Prop({ default: 'per-type' })
  pricingMode: 'per-type' | 'flat';

  @Prop({ type: Object, default: {} })
  defaultCylinderPrices: Record<string, number>; // fallback price per cylinder type when a customer has no override

  @Prop({ default: 0 })
  defaultUdharLimit: number; // default per-customer credit ceiling (0 = udhar disabled by default)

  @Prop({ default: 'INR' })
  currency: string;

  @Prop({ default: 'en' })
  defaultLocale: 'en' | 'hi';
}

@Schema({ timestamps: true })
export class Agency {
  @Prop({ required: true, unique: true, trim: true })
  name: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  owner: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Plan' })
  plan: Types.ObjectId | null;

  // Per-agency overrides layered on top of the assigned Plan's limits/features
  // when resolving effective configuration (see AgencyService.resolveConfiguration).
  @Prop({ type: Object, default: {} })
  planOverrides: { limits?: Record<string, number>; features?: Record<string, boolean> };

  @Prop({ enum: ['active', 'suspended'], default: 'active' })
  subscriptionStatus: 'active' | 'suspended';

  @Prop({ type: AgencyConfig, default: () => ({}) })
  config: AgencyConfig;
}

export const AgencySchema = SchemaFactory.createForClass(Agency);
