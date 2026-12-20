import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type DemoRequestDocument = HydratedDocument<DemoRequest>;

export const DEMO_REQUEST_STATUSES = ['new', 'called', 'demo_given', 'joined', 'not_interested'] as const;
export type DemoRequestStatus = (typeof DEMO_REQUEST_STATUSES)[number];
/** Still being worked on. The other statuses close the request. */
export const OPEN_DEMO_REQUEST_STATUSES: DemoRequestStatus[] = ['new', 'called', 'demo_given'];

export const ORDERS_PER_DAY = ['under_20', '20_to_100', 'over_100'] as const;
export type OrdersPerDay = (typeof ORDERS_PER_DAY)[number];

// Belongs to the platform, not to an agency: there is no tenant field, and
// only PLATFORM_ADMIN may read it. name, phone and note are encrypted by the
// repository (DPDP); nothing else may read this collection.
@Schema({ timestamps: true, collection: 'demo_requests' })
export class DemoRequest {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: String, required: true })
  agencyName: string;

  @Prop({ type: String, required: true })
  phone: string;

  // Blind index: finds an earlier open request from the same number.
  @Prop({ type: String, required: true, index: true })
  phoneHash: string;

  @Prop({ type: String, enum: ORDERS_PER_DAY, required: true })
  ordersPerDay: OrdersPerDay;

  @Prop({ type: String, enum: ['web', 'app'], required: true })
  source: 'web' | 'app';

  @Prop({ type: String, enum: ['en', 'hi'], required: true })
  locale: 'en' | 'hi';

  @Prop({ type: String, enum: DEMO_REQUEST_STATUSES, default: 'new' })
  status: DemoRequestStatus;

  @Prop({ type: String, default: null })
  note: string | null;

  // Last time this person asked; a repeat request moves it.
  @Prop({ type: Date, required: true })
  requestedAt: Date;

  // Set when the request is closed. MongoDB deletes the document at this time.
  @Prop({ type: Date, default: null })
  deleteAfter: Date | null;
}

export const DemoRequestSchema = SchemaFactory.createForClass(DemoRequest);
DemoRequestSchema.index({ status: 1, requestedAt: -1 });
DemoRequestSchema.index({ deleteAfter: 1 }, { expireAfterSeconds: 0 });
