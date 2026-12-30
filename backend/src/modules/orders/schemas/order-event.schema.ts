import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type OrderEventDocument = HydratedDocument<OrderEvent>;

// The order's activity timeline — one small, append-only row per lifecycle
// transition, written by OrdersService/LedgerService at the exact moment
// something happens (not reconstructed after the fact). This is genuinely
// new operational data, not a duplicate of anything else, and stays cheap:
// one short document per event, no per-field history duplication.
export enum OrderEventType {
  CREATED = 'created',
  ASSIGNED = 'assigned',
  REASSIGNED = 'reassigned',
  PICKED_UP = 'picked_up',
  // Warehouse-manager confirming (visually verifying) how many cylinders
  // were actually loaded — a witness record, not an inventory mutation
  // (that already happened in markPickedUp). See OrdersService.confirmPickup.
  PICKUP_CONFIRMED = 'pickup_confirmed',
  // Delivery Pro delivery slots — admin/manager confirmed (or adjusted) the
  // customer's proposed delivery window. See OrdersService.confirmSlot.
  SLOT_CONFIRMED = 'slot_confirmed',
  IN_TRANSIT = 'in_transit',
  DELIVERED = 'delivered',
  PARTIAL_DELIVERY = 'partial_delivery',
  CANCELLED = 'cancelled',
  PAYMENT_RECORDED = 'payment_recorded',
  CUSTOMER_VERIFIED = 'customer_verified',
  ADMIN_VERIFIED = 'admin_verified',
  // Closed with fewer cylinders than ordered — OrdersService.completePartial.
  COMPLETED_PARTIAL = 'completed_partial',
  // The agent closed it alone. A short one is COMPLETED_PARTIAL with the agent as actor.
  COMPLETED_BY_AGENT = 'completed_by_agent',
  // Agent asked the office to complete it. Internal: hidden from customers.
  COMPLETION_REQUESTED = 'completion_requested',
  COMPLETION_REJECTED = 'completion_rejected',
  // Agent wants to carry more than the order. Internal: hidden from customers.
  EXTRA_LOAD_REQUESTED = 'extra_load_requested',
  EXTRA_LOAD_APPROVED = 'extra_load_approved',
  EXTRA_LOAD_REJECTED = 'extra_load_rejected',
  // Agent fetched the rest of a loaded order from the godown. Internal too.
  LOADED_MORE = 'loaded_more',
  // Nobody took the cylinders — OrdersService.reportFailedVisit — and the
  // agency then sent the agent again.
  VISIT_FAILED = 'visit_failed',
  VISIT_AGAIN = 'visit_again',
  // A faulty cylinder of this order — CylinderProblemsService.
  PROBLEM_REPORTED = 'problem_reported',
  PROBLEM_REJECTED = 'problem_rejected',
  CYLINDER_REPLACED = 'cylinder_replaced',
  CYLINDER_REFUNDED = 'cylinder_refunded',
  // The agent saved where the customer is — DoorLocationService.
  LOCATION_SAVED = 'location_saved',
}

// minimize: false — most events (assigned, picked up, cancelled...) never
// set metadata, leaving it {}; see the note on User's schema.
@Schema({ timestamps: { createdAt: true, updatedAt: false }, minimize: false })
export class OrderEvent {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'Order', required: true, index: true })
  order: string;

  @Prop({ enum: OrderEventType, required: true })
  type: OrderEventType;

  // Who did it — null for system-generated events (rare; almost everything
  // here has a human actor: the consumer, admin, or delivery agent).
  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  actor: string | null;

  @Prop()
  note?: string;

  // Small, event-specific extras (e.g. delivered quantities, payment method)
  // — kept intentionally loose rather than one column per possible field.
  @Prop({ type: Object, default: () => ({}) })
  metadata: Record<string, unknown>;
}

export const OrderEventSchema = SchemaFactory.createForClass(OrderEvent);
OrderEventSchema.index({ agency: 1, createdAt: -1 });
// "What this agent did" on the agent's page.
OrderEventSchema.index({ agency: 1, actor: 1, createdAt: -1 });
