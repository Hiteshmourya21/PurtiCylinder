import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../../common/enums/order-status.enum';

export type OrderDocument = HydratedDocument<Order>;

// Delivery Pro delivery slots — the customer's proposed window at
// placement time. A nested schema class (not a plain `{type: Object}`
// blob) since its shape is fixed and known, unlike the dynamic-key maps
// elsewhere in this codebase — needs its own `@Schema()` so Mongoose
// applies field-level types to the subdocument (backend.md §12 item 4).
@Schema({ _id: false })
export class RequestedSlot {
  @Prop({ required: true })
  windowStart: Date;

  @Prop({ required: true })
  windowEnd: Date;
}

/** The customer's opinion of the delivery. Never sent to a delivery agent. */
@Schema({ _id: false })
export class OrderRating {
  @Prop({ required: true, min: 1, max: 5 })
  stars: number;

  @Prop({ type: String, default: null })
  note: string | null;

  @Prop({ required: true })
  ratedAt: Date;
}

export class PaymentHistoryEntry {
  @Prop({ required: true })
  amount: number;

  @Prop({ enum: PaymentMethod, required: true })
  method: PaymentMethod;

  @Prop()
  receiptNumber?: string;

  @Prop({ default: () => new Date() })
  collectedAt: Date;

  // The agent who took the money. Kept on the payment because the order can
  // be given to another agent later. Missing on payments from before day close.
  @Prop({ type: String })
  collectedBy?: string;

  // Day close: the handover in which an admin counted this cash. Null or
  // missing means the agent still has it. OFFICE_CASH means it never was with
  // an agent.
  @Prop({ type: String })
  handover?: string | null;
}

// Cash an admin or manager took while closing an order. Without this mark day
// close would wait for somebody to hand it over.
export const OFFICE_CASH = 'office';

// Set when an admin closes a part-delivered order without the rest (see
// OrdersService.completePartial). From then on the order's own
// originQuantity/totalAmount describe what was really delivered, so
// invoices, reports and targets need no special case; what the customer
// first asked for survives only here.
export interface ClosedShort {
  orderedQuantity: Record<string, number>;
  orderedTotal: number;
  undeliveredQuantity: Record<string, number>;
  reason: string;
  note: string | null;
  closedBy: string;
  closedAt: Date;
}

// The agent's request to carry more than the order, and what came of it.
// `quantity` is what was asked while pending, what was allowed once approved,
// and what was really loaded once loaded.
export interface ExtraLoad {
  status: 'pending' | 'approved' | 'rejected' | 'loaded';
  quantity: Record<string, number>;
  note: string | null;
  decidedBy: string | null;
  // Missing on requests from before this existed.
  requestedAt?: Date;
}

// The agent asked the agency to complete the order. Cleared when it is
// completed, or when more is delivered.
export interface CompletionRequest {
  status: 'pending' | 'rejected';
  // Why the rest is not coming. Null when everything was delivered.
  reason: string | null;
  at: Date;
}

// The agent went to the customer but could not hand anything over.
export interface FailedVisit {
  reason: string;
  note: string | null;
  at: Date;
  // How often this happened on the order, this time included.
  count: number;
  // Nobody has decided yet what happens next. The agent can't go again until then.
  waiting: boolean;
}

@Schema({ timestamps: true })
export class Order {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId — see backend.md's "Human-Readable String IDs".
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  consumer: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  deliveryAgent: string | null;

  @Prop({ type: SchemaTypes.String, ref: 'Warehouse', required: true })
  sourceWarehouse: string;

  // Snapshot of the consumer's User.area at placement time (Delivery Pro's
  // area-wise performance breakdown) — not a live reference, so a later
  // edit to the customer's area never retroactively changes historical
  // area-performance numbers, same idiom as unitPrices below. Explicit
  // `type: String` — see backend.md §12 item 6.
  @Prop({ type: String, default: null })
  area: string | null;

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

  // Delivery Pro SLA (see delivery-sla module). `null` = no priority set —
  // deliberately distinct from "normal" (2026-09-19 revision: "no priority"
  // and "normal priority" are different things, see the Delivery Pro
  // expansion brief §25). Admin picks one at assignment time; never forced.
  // Explicit `type: String` required — reflect-metadata can't infer a
  // design-type for a union that includes `null` (see backend.md §12 item
  // 6, found the same way there: passes tsc/nest build, only breaks at
  // actual app boot).
  @Prop({ type: String, enum: ['normal', 'high', 'urgent'], default: null })
  priority: 'normal' | 'high' | 'urgent' | null;

  // Admin-entered explicit delivery deadline — takes precedence over the
  // SLA-derived one below when set (see OrdersService.computePromisedDeliveryBy).
  @Prop({ type: Date, default: null })
  expectedDeliveryBy: Date | null;

  // Computed once at assignment — either copied from `expectedDeliveryBy`
  // (if the admin set one) or derived from the agency's configurable
  // per-priority SLA minutes (Agency.config.defaultSlaMinutes), ONLY when
  // SLA is enabled AND `priority` is set. Stays null otherwise — a delay is
  // only ever calculated when one of those two conditions actually applied
  // at assignment time (see §27 of the expansion brief: never an arbitrary
  // delay just because an order is old). Never retroactively recomputed if
  // the agency's SLA settings change later — this is the deadline that was
  // actually applicable when the order was assigned.
  @Prop({ type: Date, default: null })
  promisedDeliveryBy: Date | null;

  // Set once by the delay-detection cron so a breached order doesn't
  // re-notify/re-flag on every run — see DeliverySlaService.
  @Prop({ type: Date, default: null })
  delayFlaggedAt: Date | null;

  // Delivery Pro delivery slots — the customer's proposed window, set only
  // at placement (see PlaceOrderDto.requestedSlot), never edited afterward
  // by the customer. `null` for every order placed before this existed, or
  // where the customer didn't propose one.
  @Prop({ type: RequestedSlot, default: null })
  requestedSlot: RequestedSlot | null;

  // Set once admin/manager acts on `requestedSlot` (OrdersService.confirmSlot)
  // — the decision itself (confirmed-as-is vs. adjusted) isn't its own field;
  // it's derived by comparing `expectedDeliveryBy` to `requestedSlot.windowEnd`,
  // avoiding a second parallel "confirmed window" concept (see the Increment 3
  // writeup) — confirming/adjusting a slot just sets `expectedDeliveryBy`,
  // which already flows into assignment/SLA exactly like an admin-entered
  // deadline always has.
  @Prop({ type: Date, default: null })
  slotConfirmedAt: Date | null;

  // The agent's report, on a partial delivery, that the customer doesn't
  // want the remaining cylinders. Doesn't close anything: it asks an admin
  // to, and frees the agent to start their next delivery.
  @Prop({ type: Boolean, default: false })
  restNotNeeded: boolean;

  @Prop({ type: Object, default: null })
  closedShort: ClosedShort | null;

  @Prop({ type: Object, default: null })
  extraLoad: ExtraLoad | null;

  @Prop({ type: Object, default: null })
  completionRequest: CompletionRequest | null;

  @Prop({ type: Object, default: null })
  failedVisit: FailedVisit | null;

  @Prop({ type: OrderRating, default: null })
  rating: OrderRating | null;
}

export const OrderSchema = SchemaFactory.createForClass(Order);

// Each list, report and day close asks for one agency's orders by one of these.
// Without them every page reads all orders the agency ever had.
OrderSchema.index({ agency: 1, createdAt: -1 });
OrderSchema.index({ agency: 1, status: 1, createdAt: -1 });
OrderSchema.index({ agency: 1, deliveryAgent: 1, createdAt: -1 });
// Also answers "when did each customer last order" without reading any order.
OrderSchema.index({ agency: 1, consumer: 1, createdAt: -1 });
OrderSchema.index({ agency: 1, 'paymentHistory.collectedAt': -1 });
OrderSchema.index({ agency: 1, 'paymentHistory.method': 1, 'paymentHistory.handover': 1 });
