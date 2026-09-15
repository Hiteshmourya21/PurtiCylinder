import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type PerformanceTargetDocument = HydratedDocument<PerformanceTarget>;

// Managing Pro's target tracking — deliberately generic (metricKey is a
// free string, not an enum) so a future metric (collection amount,
// attendance rate, ...) is a new case in PerformanceTargetsService's
// achievement calculation, never a schema change. Only "deliveriesCompleted"
// is actually computed today — see premiumModules.md's own note on this.
@Schema({ timestamps: true, minimize: false })
export class PerformanceTarget {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  user: string;

  @Prop({ required: true })
  metricKey: string;

  @Prop({ enum: ['daily', 'weekly', 'monthly'], required: true })
  period: 'daily' | 'weekly' | 'monthly';

  @Prop({ required: true })
  targetValue: number;

  @Prop({ required: true })
  periodStart: Date;

  @Prop({ required: true })
  periodEnd: Date;
}

export const PerformanceTargetSchema = SchemaFactory.createForClass(PerformanceTarget);
