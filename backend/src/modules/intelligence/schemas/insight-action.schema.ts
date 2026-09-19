import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type InsightActionDocument = HydratedDocument<InsightAction>;

export type InsightSeverity = 'info' | 'warning' | 'critical';
export type InsightStatus = 'open' | 'dismissed' | 'actioned';
// Coarse grouping for the Action Center — derived from `type`'s prefix at
// write time (see lib/insight-categories.ts), not admin-editable.
export type InsightCategory =
  'sales' | 'customer' | 'delivery' | 'attendance' | 'inventory' | 'agent' | 'other';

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

  @Prop({
    enum: ['sales', 'customer', 'delivery', 'attendance', 'inventory', 'agent', 'other'],
    default: 'other',
    index: true,
  })
  category: InsightCategory;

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

  // Dedup key: `${agencyId}:${type}:${relatedEntityId ?? 'agency'}` —
  // deliberately NOT period-scoped (revised 2026-09-19; see
  // intelligence-actions.service.ts). It used to include the report's
  // `from` date, which meant the daily proactive scheduler's rolling
  // 30-day window produced a brand-new row every single day for the same
  // ongoing condition (e.g. "still low stock") instead of refreshing one —
  // exactly the duplicate-row spam this field exists to prevent. The
  // agencyId prefix isn't optional once period is dropped: without it,
  // two different agencies' identical agency-wide insight (e.g.
  // `business_low_stock:agency`) would collide on this field's unique
  // index — entity-scoped keys were already safe (ids embed the agency),
  // this only matters for the `:agency` fallback.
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
