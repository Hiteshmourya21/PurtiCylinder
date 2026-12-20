import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type BusinessDayDocument = HydratedDocument<BusinessDay>;

// One agency's cash for one day. Every settled handover adds to the totals in
// its own transaction, so settling and closing at the same moment conflict
// instead of leaving a closed day with missing cash.
@Schema({ timestamps: true, collection: 'business_days' })
export class BusinessDay {
  // `{agencyId}-{YYYY-MM-DD}`: there can only ever be one.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: Number, default: 0 })
  handovers: number;

  @Prop({ type: Number, default: 0 })
  expectedCash: number;

  @Prop({ type: Number, default: 0 })
  countedCash: number;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  closedBy: string | null;

  @Prop({ type: Date, default: null })
  closedAt: Date | null;
}

export const BusinessDaySchema = SchemaFactory.createForClass(BusinessDay);
BusinessDaySchema.index({ agency: 1, date: -1 });
