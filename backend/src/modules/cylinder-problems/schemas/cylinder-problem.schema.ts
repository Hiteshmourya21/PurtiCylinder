import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type CylinderProblemDocument = HydratedDocument<CylinderProblem>;

// Stable codes, not free text: the frontend translates them.
export enum CylinderProblemKind {
  LEAK = 'leak',
  VALVE = 'valve',
  UNDERWEIGHT = 'underweight',
  DAMAGED = 'damaged',
  OTHER = 'other',
}

export enum CylinderProblemWish {
  REPLACEMENT = 'replacement',
  MONEY = 'money',
}

export enum CylinderProblemStatus {
  REPORTED = 'reported',
  // An agent was chosen and will visit.
  ASSIGNED = 'assigned',
  DONE = 'done',
  REJECTED = 'rejected',
}

/** A faulty cylinder from a delivered order: swapped, or taken back for its price. */
@Schema({ timestamps: true })
export class CylinderProblem {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  customer: string;

  @Prop({ type: SchemaTypes.String, ref: 'Order', required: true, index: true })
  order: string;

  @Prop({ type: String, required: true })
  cylinderType: string;

  @Prop({ required: true })
  quantity: number;

  @Prop({ type: String, enum: CylinderProblemKind, required: true })
  problem: CylinderProblemKind;

  @Prop({ type: String, default: null })
  note: string | null;

  @Prop({ type: String, enum: CylinderProblemWish, required: true })
  wish: CylinderProblemWish;

  @Prop({ type: String, enum: CylinderProblemStatus, default: CylinderProblemStatus.REPORTED })
  status: CylinderProblemStatus;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  reportedBy: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  agent: string | null;

  // The customer gives it at the door. Cleared once done.
  @Prop({ type: String, default: null })
  otp: string | null;

  // Why the agency said no.
  @Prop({ type: String, default: null })
  decisionNote: string | null;

  // What went to the khata when the customer wanted the money.
  @Prop({ default: 0 })
  creditAmount: number;

  @Prop({ type: Date, default: null })
  doneAt: Date | null;
}

export const CylinderProblemSchema = SchemaFactory.createForClass(CylinderProblem);
CylinderProblemSchema.index({ agency: 1, status: 1, createdAt: -1 });
CylinderProblemSchema.index({ agency: 1, customer: 1 });
CylinderProblemSchema.index({ agency: 1, agent: 1, status: 1 });
