import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type DeliveryPhotoDocument = HydratedDocument<DeliveryPhoto>;

/** Which photo belongs to which order. The picture itself is at Cloudinary, under the same id. */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class DeliveryPhoto {
  // Random, so the name of the picture says nothing about the agency or the order.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'Order', required: true })
  order: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  consumer: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  takenBy: string;

  @Prop({ type: Number, default: 0 })
  bytes: number;

  // Set: nobody sees the photo, and from this time on it is deleted at
  // Cloudinary. A new photo starts like this, until its upload has succeeded.
  @Prop({ type: Date, default: null })
  removeAt: Date | null;

  createdAt: Date;
}

export const DeliveryPhotoSchema = SchemaFactory.createForClass(DeliveryPhoto);

DeliveryPhotoSchema.index({ agency: 1, order: 1 });
DeliveryPhotoSchema.index({ agency: 1, consumer: 1 });
DeliveryPhotoSchema.index({ removeAt: 1, createdAt: 1 });
