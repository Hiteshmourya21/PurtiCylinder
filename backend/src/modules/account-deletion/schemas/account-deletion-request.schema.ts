import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { Role } from '../../../common/enums/role.enum';

export type AccountDeletionRequestDocument = HydratedDocument<AccountDeletionRequest>;

export const DELETION_STATUSES = ['waiting', 'done', 'cancelled'] as const;
export type DeletionStatus = (typeof DELETION_STATUSES)[number];

// Proof that someone asked, and when it was done. It must outlive the data it
// is about, so it holds ids only: never a name, email or phone.
@Schema({ timestamps: true, collection: 'account_deletion_requests' })
export class AccountDeletionRequest {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  user: string;

  @Prop({ type: String, enum: Object.values(Role), required: true })
  role: Role;

  @Prop({ type: String, enum: DELETION_STATUSES, default: 'waiting' })
  status: DeletionStatus;

  @Prop({ type: Date, required: true })
  requestedAt: Date;

  // Who asked: the person, or an admin on their behalf.
  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  requestedBy: string;

  @Prop({ type: Date, default: null })
  finishedAt: Date | null;
}

export const AccountDeletionRequestSchema = SchemaFactory.createForClass(AccountDeletionRequest);
AccountDeletionRequestSchema.index({ status: 1, requestedAt: 1 });
AccountDeletionRequestSchema.index(
  { user: 1 },
  { name: 'one_waiting_per_user', unique: true, partialFilterExpression: { status: 'waiting' } },
);
