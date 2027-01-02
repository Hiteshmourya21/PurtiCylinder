import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { REPAYMENT_METHODS, RepaymentMethod } from '../../../common/enums/order-status.enum';
import { LedgerEntryType } from '../../../common/enums/ledger.enum';

export type LedgerEntryDocument = HydratedDocument<LedgerEntry>;

// The udhar (debt) ledger. Every credit issuance and repayment is an
// immutable, audited row here — replacing the old backend's ad hoc, mutable
// `credit.current` counter with a real, traceable balance history.
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class LedgerEntry {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  customer: string;

  @Prop({ enum: LedgerEntryType, required: true })
  type: LedgerEntryType;

  // Positive = increases what the customer owes (udhar_given, order_credit_charge).
  // Negative = decreases it (payment_received). `adjustment` can be either sign.
  @Prop({ required: true })
  amount: number;

  @Prop({ type: SchemaTypes.String, ref: 'Order', default: null })
  relatedOrder: string | null;

  @Prop()
  note?: string;

  // How a repayment was paid. Null on every other entry, and on older repayments.
  @Prop({ type: String, enum: REPAYMENT_METHODS, default: null })
  method: RepaymentMethod | null;

  // The agent who took the money from the customer. Null when the office did.
  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  collectedBy: string | null;

  // The day-close handover that counted an agent's cash. Null until then.
  @Prop({ type: String, default: null })
  handover: string | null;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  createdBy: string;

  // Running balance immediately after this entry — denormalized so a
  // statement page never has to replay the whole history to render.
  @Prop({ required: true })
  balanceAfter: number;
}

export const LedgerEntrySchema = SchemaFactory.createForClass(LedgerEntry);
LedgerEntrySchema.index({ agency: 1, createdAt: -1 });
LedgerEntrySchema.index(
  { agency: 1, collectedBy: 1, createdAt: -1 },
  { name: 'collected_by_agents', partialFilterExpression: { collectedBy: { $type: 'string' } } },
);
