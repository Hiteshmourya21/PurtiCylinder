import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PlanDocument = HydratedDocument<Plan>;

// Open-ended limits/features (mirrors the reference project's PlanConfigEditor
// pattern) so new gated capabilities don't require a schema migration —
// adding a feature is just adding a key. Backend re-checks these on every
// gated write; the frontend only uses them to decide what to show.
// minimize: false — limits/features can legitimately be {} (a bare-bones
// free plan); see the note on User's schema for why that needs disabling.
@Schema({ timestamps: true, minimize: false })
export class Plan {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ required: true, unique: true })
  name: string;

  @Prop({ required: true, unique: true })
  slug: string;

  @Prop({ type: Object, default: () => ({}) })
  limits: Record<string, number>; // e.g. { maxWarehouses: 1, maxDeliveryAgents: 3, maxOrdersPerMonth: 500 }

  @Prop({ type: Object, default: () => ({}) })
  features: Record<string, boolean>; // e.g. { multiWarehouse: false, udharManagement: true, analyticsExport: false }

  @Prop({ default: false })
  isDefault: boolean;

  @Prop({ default: true })
  isActive: boolean;

  // On the public website. Off by default: a plan can be a private deal.
  @Prop({ default: false })
  isPublic: boolean;

  // Billing metadata only — no payment gateway/invoicing wired up yet.
  @Prop({ enum: ['monthly', 'quarterly', 'annual', 'one-time'], default: 'monthly' })
  billingPeriod: 'monthly' | 'quarterly' | 'annual' | 'one-time';

  @Prop({ default: 0 })
  price: number;

  // Charged once a year, starting a year after an agency joins. 0 = none.
  // The agency's own due date is Agency.maintenanceDueAt.
  @Prop({ default: 0 })
  maintenancePrice: number;
}

export const PlanSchema = SchemaFactory.createForClass(Plan);
