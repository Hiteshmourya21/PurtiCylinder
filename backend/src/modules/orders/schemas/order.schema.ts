import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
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
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId — see backend.md's "Human-Readable String IDs".
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  consumer: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null, index: true })
  deliveryAgent: string | null;

  @Prop({ type: SchemaTypes.String, ref: 'Warehouse', required: true })
  sourceWarehouse: string;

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

  // Delivery Pro SLA (see delivery-sla module). `normal` unless an admin
  // explicitly raises it at assignment time.
  @Prop({ enum: ['normal', 'high', 'urgent'], default: 'normal' })
  priority: 'normal' | 'high' | 'urgent';

  // Computed once at assignment from the agency's configurable per-priority
  // SLA minutes (Agency.config.defaultSlaMinutes) — null until assigned, and
  // for orders placed before this field existed.
  @Prop({ type: Date, default: null })
  promisedDeliveryBy: Date | null;

  // Set once by the delay-detection cron so a breached order doesn't
  // re-notify/re-flag on every run — see DeliverySlaService.
  @Prop({ type: Date, default: null })
  delayFlaggedAt: Date | null;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
