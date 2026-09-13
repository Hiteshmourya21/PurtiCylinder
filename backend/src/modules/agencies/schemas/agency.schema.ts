import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type AgencyDocument = HydratedDocument<Agency>;

// Per-agency configurable business rules — replaces the old backend's
// hardcoded cylinder-type/pricing-formula constants so onboarding a new
// agency never requires a code change.
//
// Must be its own @Schema() (not just a plain class with @Prop() fields) —
// without that, @nestjs/mongoose has no sub-schema to cast the nested
// `Agency.config` object through, and every field default below silently
// never applies (agency.config comes back `undefined`, not `{}`).
// minimize: false — defaultCylinderPrices starts as {} for a fresh agency;
// Mongoose silently drops empty-object fields on save otherwise (see
// User's schema note in modules/users/schemas/user.schema.ts).
@Schema({ _id: false, minimize: false })
export class AgencyConfig {
  @Prop({ type: [String], default: ['14.2'] })
  cylinderTypes: string[]; // sizes in kg, as strings (used as Map keys everywhere)

  @Prop({ default: 'per-type' })
  pricingMode: 'per-type' | 'flat';

  @Prop({ type: Object, default: () => ({}) })
  defaultCylinderPrices: Record<string, number>; // fallback price per cylinder type when a customer has no override

  @Prop({ default: 0 })
  defaultUdharLimit: number; // default per-customer credit ceiling (0 = udhar disabled by default)

  @Prop({ default: 'INR' })
  currency: string;

  @Prop({ default: 'en' })
  defaultLocale: 'en' | 'hi';

  // A warehouse's stock for a cylinder type at or below this is "low stock"
  // for dashboard alerts/analytics. One agency-wide number rather than
  // per-type thresholds — simplest thing that's still useful; revisit if an
  // agency actually asks for per-type control.
  @Prop({ default: 10 })
  lowStockThreshold: number;
}

export const AgencyConfigSchema = SchemaFactory.createForClass(AgencyConfig);

// minimize: false — planOverrides/theme both start as {} for a fresh
// agency; see the note on AgencyConfig above / User's schema.
@Schema({ timestamps: true, minimize: false })
export class Agency {
  @Prop({ required: true, unique: true, trim: true })
  name: string;

  // type: SchemaTypes.ObjectId, not Types.ObjectId — see User.agency's note
  // in modules/users/schemas/user.schema.ts.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  owner: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Plan' })
  plan: Types.ObjectId | null;

  // Per-agency overrides layered on top of the assigned Plan's limits/features
  // when resolving effective configuration (see AgencyService.resolveConfiguration).
  @Prop({ type: Object, default: () => ({}) })
  planOverrides: { limits?: Record<string, number>; features?: Record<string, boolean> };

  @Prop({ enum: ['active', 'suspended'], default: 'active' })
  subscriptionStatus: 'active' | 'suspended';

  @Prop({ type: AgencyConfigSchema, default: () => ({}) })
  config: AgencyConfig;

  // Sparse overrides on top of DEFAULT_THEME (see common/theme/default-theme.ts)
  // — an agency only needs to store the handful of tokens it actually
  // customizes (usually just `primary`). Gated behind the `whiteLabel` plan
  // feature for editing; anyone can still resolve/view the effective theme.
  @Prop({ type: Object, default: () => ({}) })
  theme: { light?: Record<string, string>; dark?: Record<string, string> };
}

export const AgencySchema = SchemaFactory.createForClass(Agency);
