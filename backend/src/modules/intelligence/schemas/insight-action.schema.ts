import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type InsightActionDocument = HydratedDocument<InsightAction>;

export type InsightSeverity = 'info' | 'warning' | 'critical';
export type InsightStatus = 'open' | 'dismissed' | 'actioned';

// Persisted, dismissible recommendation — the shared model backing the
// Action Center across Intelligence/Delivery/Managing Pro (see
// premiumModules.md §4). Intelligence Pro is the first writer; deliberately
// generic (type/relatedEntity are free strings, not enums) so Delivery Pro's
// delay alerts and Managing Pro's underperformance flags can reuse this
// collection later without a schema change.
@Schema({ timestamps: true, minimize: false })
export class InsightAction {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  // Free string, not an enum — e.g. "customer_inactive", "udhar_increase",
  // "agent_target_below_expectation". New insight types never need a schema
  // migration; see intelligence/lib/insight-rules.ts for the list that
  // actually generates today.
  @Prop({ required: true, index: true })
  type: string;

  @Prop({ enum: ['info', 'warning', 'critical'], required: true })
  severity: InsightSeverity;

  @Prop({ required: true })
  message: string;

  @Prop({ type: String, default: null })
  recommendedAction: string | null;

  // What this insight is about, e.g. relatedEntityType "customer" /
  // relatedEntityId "purti-u-000012" — lets the Action Center link straight
  // to the customer/order/agent page. Both null for agency-wide insights.
  @Prop({ type: String, default: null })
  relatedEntityType: string | null;

  @Prop({ type: String, default: null })
  relatedEntityId: string | null;

  @Prop({ enum: ['open', 'dismissed', 'actioned'], default: 'open', index: true })
  status: InsightStatus;

  // Dedup key (e.g. `${type}:${relatedEntityId}:${periodStart}`) — insight
  // generation runs on every report view/dashboard load (no scheduler
  // exists yet, see premiumModules.md infra gap #1), so without this the
  // same real insight would create a new row every time. Upserted on, not
  // exposed to the frontend.
  @Prop({ required: true, unique: true })
  dedupeKey: string;

  @Prop({ required: true })
  generatedAt: Date;

  @Prop({ type: Date, default: null })
  actionedAt: Date | null;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  actionedBy: string | null;
}

export const InsightActionSchema = SchemaFactory.createForClass(InsightAction);
