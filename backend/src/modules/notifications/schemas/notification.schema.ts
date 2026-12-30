import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type NotificationDocument = HydratedDocument<Notification>;

export enum NotificationType {
  ORDER_PLACED = 'order_placed',
  ORDER_ASSIGNED = 'order_assigned',
  DELIVERY_STARTED = 'delivery_started',
  DELIVERY_COMPLETED = 'delivery_completed',
  DELIVERY_DELAYED = 'delivery_delayed',
  DELIVERY_VERIFIED = 'delivery_verified',
  ORDER_COMPLETED = 'order_completed',
  PAYMENT_RECEIVED = 'payment_received',
  UDHAR_GIVEN = 'udhar_given',
  UDHAR_OVERDUE = 'udhar_overdue',
  CREDIT_LIMIT_EXCEEDED = 'credit_limit_exceeded',
  LOW_STOCK = 'low_stock',
  PICKUP_REQUESTED = 'pickup_requested',
  PICKUP_APPROVED = 'pickup_approved',
  PICKUP_REJECTED = 'pickup_rejected',
  // Day close: an agent sent their cash count, or an admin counted it.
  HANDOVER_SUBMITTED = 'handover_submitted',
  HANDOVER_SETTLED = 'handover_settled',
  GENERAL = 'general',
  // Managing Pro — a manager's 2-step-verification-gated action is awaiting
  // admin sign-off, or that decision has now been made.
  MANAGER_APPROVAL_REQUESTED = 'manager_approval_requested',
  MANAGER_ACTION_DECIDED = 'manager_action_decided',
  // Someone asked to delete their account but still has something to settle.
  CUSTOMER_DELETION_REQUESTED = 'customer_deletion_requested',
  AGENT_DELETION_REQUESTED = 'agent_deletion_requested',
}

// The single choke point for every in-app notification — this is also
// where a future push-notification send would hook in (one place, not
// scattered across every service that wants to notify someone). Kept
// intentionally small and capped per-recipient (see NotificationsService)
// rather than growing forever, per the storage-efficiency constraint.
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Notification {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  recipient: string;

  @Prop({ enum: NotificationType, required: true })
  type: NotificationType;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  message: string;

  @Prop({ type: SchemaTypes.String, ref: 'Order', default: null })
  relatedOrder: string | null;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  relatedCustomer: string | null;

  // The request this is about, when somebody has to answer it (see request-ref.ts).
  @Prop({ type: String, default: null })
  requestRef: string | null;

  @Prop({ default: false })
  isRead: boolean;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);

// Counting the unread ones uses it too: a person keeps at most 200.
NotificationSchema.index({ recipient: 1, createdAt: -1 });
