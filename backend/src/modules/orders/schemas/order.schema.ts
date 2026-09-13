import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../../common/enums/order-status.enum';

export type OrderDocument = HydratedDocument<Order>;

export class PaymentHistoryEntry {
  @Prop({ required: true })
  amount: number;

  @Prop({ enum: PaymentMethod, required: true })
  method: PaymentMethod;

  @Prop()
  receiptNumber?: string;

  @Prop({ default: () => new Date() })
  collectedAt: Date;
}

@Schema({ timestamps: true })
export class Order {
  // type: SchemaTypes.ObjectId (schema-type descriptor), not Types.ObjectId
  // (the id-value class) — see the note in User.agency for why that
  // distinction matters (the latter silently degrades to Mixed).
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true, index: true })
  consumer: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', default: null, index: true })
  deliveryAgent: Types.ObjectId | null;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Warehouse', required: true })
  sourceWarehouse: Types.ObjectId;

  // Remaining quantity to be delivered per cylinder type. Plain Object, not
  // Mongoose Map — see the note on User.cylinderPrices.
  @Prop({ type: Object, required: true })
  quantity: Record<string, number>;

  // Snapshot of what was originally ordered (used to compute delivered amounts).
  @Prop({ type: Object, required: true })
  originQuantity: Record<string, number>;

  // Per-cylinder-type price snapshot at order-placement time (consumer
  // override or agency default, whichever resolvePrice picked) — lets the
  // delivery-completion UI suggest a payment amount scaled to what's
  // actually being delivered on a partial visit, not just the order's flat
  // remaining total. Empty on orders placed before this field existed.
  @Prop({ type: Object, default: {} })
  unitPrices: Record<string, number>;

  @Prop({ required: true })
  totalAmount: number;

  @Prop({ default: 0 })
  amountCollected: number;

  @Prop({ default: 0 })
  amountRemaining: number;

  @Prop({ type: [PaymentHistoryEntry], default: [] })
  paymentHistory: PaymentHistoryEntry[];

  @Prop({ enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Prop({ enum: PaymentStatus, default: PaymentStatus.UNPAID })
  paymentStatus: PaymentStatus;

  // True only once the order has passed both verification steps (status ===
  // COMPLETED) — NOT merely "fully delivered". See OrdersService.deliver /
  // verifyCustomer / verifyAdmin.
  @Prop({ default: false })
  isDone: boolean;

  // A payment collected against this order can exceed what it still owes
  // (e.g. the customer settles part of their general udhar balance at the
  // same time). That excess is held here — NOT applied to the customer's
  // udharBalanceCache — until admin verification, so an agent can't quietly
  // claim a repayment that was never actually reconciled.
  @Prop({ default: 0 })
  pendingRepaymentAmount: number;

  @Prop({ type: Date, default: null })
  customerVerifiedAt: Date | null;

  @Prop({ type: Date, default: null })
  adminVerifiedAt: Date | null;

  // Shared secret between admin/customer, read aloud to the delivery agent
  // at the door before a delivery/partial-delivery can be recorded — proves
  // the agent actually reached the right customer. Regenerated on every
  // partial delivery (see OrdersService.deliver) so a stale OTP can't be
  // reused for a later visit; cleared once the order is fully delivered.
  // OrdersService strips this field out of every response a delivery agent
  // can see — never rely on the schema alone to hide it.
  @Prop({ type: String, default: null })
  deliveryOtp: string | null;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
