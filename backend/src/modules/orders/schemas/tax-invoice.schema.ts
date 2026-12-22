import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import type { TaxInvoiceLine, TaxInvoiceTotals } from '../lib/tax-invoice';

export type TaxInvoiceDocument = HydratedDocument<TaxInvoice>;

/**
 * What must never change once a GST invoice is issued: its number, date, the
 * seller's details and the tax. Not a stored file: the page is drawn from this
 * and the order each time. The customer's name and address come from their account.
 */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class TaxInvoice {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'Order', required: true, unique: true })
  order: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  consumer: string;

  @Prop({ type: String, required: true })
  number: string;

  @Prop({ type: Date, required: true })
  issuedAt: Date;

  @Prop({ type: Object, required: true })
  seller: { legalName: string; gstin: string; address: string; stateCode: string };

  // PII, encrypted by the repository. Null without one, or once the account is deleted.
  @Prop({ type: String, default: null })
  buyerGstin: string | null;

  /** Place of supply. IGST when it differs from the seller's state. */
  @Prop({ type: String, required: true })
  buyerStateCode: string;

  @Prop({ type: [Object], required: true })
  lines: TaxInvoiceLine[];

  @Prop({ type: Object, required: true })
  totals: TaxInvoiceTotals;
}

export const TaxInvoiceSchema = SchemaFactory.createForClass(TaxInvoice);
TaxInvoiceSchema.index({ agency: 1, number: 1 }, { unique: true });
TaxInvoiceSchema.index({ agency: 1, consumer: 1 });
