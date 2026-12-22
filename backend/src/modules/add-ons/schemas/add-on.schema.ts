import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AddOnDocument = HydratedDocument<AddOn>;

// A paid extra, independent of an agency's Plan — unlocks one or more
// feature keys at once (see AgenciesService.resolveFeaturesWithAddOns) for a
// configurable price/billing period, so a "bundle" add-on (e.g. Delivery Pro
// including Live Tracking) doesn't need to be sold/assigned as several
// separate rows. Billing is metadata only here — no payment gateway/
// invoicing wired up yet.
@Schema({ timestamps: true, minimize: false })
export class AddOn {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ required: true, unique: true })
  name: string;

  @Prop({ required: true, unique: true })
  slug: string;

  @Prop({ default: '' })
  description: string;

  // The feature keys this add-on grants once assigned to an agency and
  // active — e.g. ["deliveryPro", "liveTracking"]. Plain strings, not an
  // enum, so a new add-on can unlock a new feature without a schema change.
  @Prop({ type: [String], default: [] })
  features: string[];

  // Deprecated — the single-feature shape every add-on used before
  // bundling existed. Kept ONLY so add-ons created before this change keep
  // resolving correctly (see resolveFeaturesWithAddOns's fallback); every
  // new create/update writes `features` instead and never touches this.
  @Prop({ type: String, default: null })
  feature: string | null;

  @Prop({ default: 0 })
  price: number;

  @Prop({ enum: ['monthly', 'quarterly', 'annual'], default: 'monthly' })
  billingPeriod: 'monthly' | 'quarterly' | 'annual';

  @Prop({ default: true })
  isActive: boolean;

  // On the public website. Off by default: a plan can be a private deal.
  @Prop({ default: false })
  isPublic: boolean;
}

export const AddOnSchema = SchemaFactory.createForClass(AddOn);
