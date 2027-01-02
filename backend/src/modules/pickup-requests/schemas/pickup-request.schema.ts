import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type PickupRequestDocument = HydratedDocument<PickupRequest>;

export enum PickupRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

// An agent asking a customer's permission before collecting cylinders from
// their home — the customer only ever sees "how many of each type," never
// filled/empty. The agent asks for a number per type (requestedQuantities). On
// approval the customer confirms their own per-type count (defaulting to what
// was asked in the frontend's approval dialog); the backend clamps it to whatever's actually still on
// hand and never trusts it outright (see
// OrdersService.collectEmptiesFromCustomer) — a customer can under-report
// (e.g. some were already used) but never claim more than they have.
// minimize: false — collectedQuantities stays {} until responded to (and can
// legitimately stay {} even after approval if the customer had nothing left);
// see the note on User's schema for why that needs disabling.
@Schema({ timestamps: true, minimize: false })
export class PickupRequest {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  agent: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  customer: string;

  @Prop({ type: [String], required: true })
  cylinderTypes: string[];

  // What the customer appeared to have when the agent asked — shown to the
  // customer as context in the approval prompt. Purely informational; the
  // actual transfer on approval re-reads live inventory (see collectedQuantities).
  @Prop({ type: Object, default: () => ({}) })
  snapshotQuantities: Record<string, number>;

  // How many the agent asked for. The customer can hand over fewer, never more.
  // {} on requests from before this existed: all of each size.
  @Prop({ type: Object, default: () => ({}) })
  requestedQuantities: Record<string, number>;

  // What was ACTUALLY moved once approved — filled in by respond(); stays
  // {} for a pending or rejected request.
  @Prop({ type: Object, default: () => ({}) })
  collectedQuantities: Record<string, number>;

  @Prop({ enum: PickupRequestStatus, default: PickupRequestStatus.PENDING })
  status: PickupRequestStatus;

  @Prop({ type: Date, default: null })
  respondedAt: Date | null;

  // The customer has no phone to approve on, so the office answers (or the
  // agent alone, see AgencyConfig.pickupWithoutPhoneMode).
  @Prop({ default: false })
  noPhone: boolean;

  // Who answered. Null while pending, and on answers from before this existed.
  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  answeredBy: string | null;
}

export const PickupRequestSchema = SchemaFactory.createForClass(PickupRequest);
