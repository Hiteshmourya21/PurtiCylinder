import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type ExpenseDocument = HydratedDocument<Expense>;

// `cylinders` is what the agency pays for its refills: by far its largest cost,
// so without it "left over" would mean nothing.
export enum ExpenseCategory {
  CYLINDERS = 'cylinders',
  FUEL = 'fuel',
  SALARY = 'salary',
  RENT = 'rent',
  VEHICLE = 'vehicle',
  OTHER = 'other',
}

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Expense {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  // The Indian calendar day it was paid, YYYY-MM-DD.
  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: String, enum: ExpenseCategory, required: true })
  category: ExpenseCategory;

  @Prop({ type: Number, required: true, min: 0 })
  amount: number;

  @Prop({ type: String, default: null })
  note: string | null;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  createdBy: string;
}

export const ExpenseSchema = SchemaFactory.createForClass(Expense);
ExpenseSchema.index({ agency: 1, date: -1 });
