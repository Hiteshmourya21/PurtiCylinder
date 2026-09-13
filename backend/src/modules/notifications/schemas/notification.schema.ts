import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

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
  GENERAL = 'general',
}

// The single choke point for every in-app notification — this is also
// where a future push-notification send would hook in (one place, not
// scattered across every service that wants to notify someone). Kept
// intentionally small and capped per-recipient (see NotificationsService)
// rather than growing forever, per the storage-efficiency constraint.
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Notification {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true, index: true })
  recipient: Types.ObjectId;

  @Prop({ enum: NotificationType, required: true })
  type: NotificationType;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  message: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Order', default: null })
  relatedOrder: Types.ObjectId | null;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', default: null })
  relatedCustomer: Types.ObjectId | null;

  @Prop({ default: false, index: true })
  isRead: boolean;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
