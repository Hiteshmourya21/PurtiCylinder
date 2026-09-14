import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AddOnDocument = HydratedDocument<AddOn>;

// A paid extra, independent of an agency's Plan — unlocks exactly one
// feature key (see AgenciesService.resolveFeaturesWithAddOns) for a
// configurable price/billing period. Billing is metadata only here — no
// payment gateway/invoicing wired up yet.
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

  // The feature key this add-on grants once assigned to an agency and
  // active — e.g. "liveTracking". Plain string, not an enum, so a new
  // add-on can unlock a new feature without a schema change.
  @Prop({ required: true })
  feature: string;

  @Prop({ default: 0 })
  price: number;

  @Prop({ enum: ['monthly', 'quarterly', 'annual'], default: 'monthly' })
  billingPeriod: 'monthly' | 'quarterly' | 'annual';

  @Prop({ default: true })
  isActive: boolean;
}

export const AddOnSchema = SchemaFactory.createForClass(AddOn);
