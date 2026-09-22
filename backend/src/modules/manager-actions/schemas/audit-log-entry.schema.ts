import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import { PendingManagerActionTargetType } from './pending-manager-action.schema';

export type AuditLogEntryDocument = HydratedDocument<AuditLogEntry>;

export type AuditLogEntryStatus = 'completed' | 'pending_approval' | 'approved' | 'rejected';

/**
 * Append-only "what did this manager do" trail — the user's own "main
 * focus" for this round. One row per event in a gated action's lifecycle
 * (submitted-and-ran-immediately, submitted-and-deferred, later
 * approved-by-admin, later rejected-by-admin) rather than one row mutated
 * in place, so admin can see the full history including who decided a
 * pending request and when. Written only for a Role.MANAGER actor — an
 * admin's own actions aren't audited here (see the increment-2 writeup for
 * why: the user's ask was specifically "what a manager did," not a general
 * admin activity log).
 */
@Schema({ timestamps: true, minimize: false })
export class AuditLogEntry {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  manager: string;

  @Prop({ required: true })
  managerName: string;

  @Prop({ enum: Object.values(ManagerPermissionKey), required: true })
  permission: ManagerPermissionKey;

  @Prop({ required: true })
  targetType: PendingManagerActionTargetType;

  @Prop({ type: String, default: null })
  targetId: string | null;

  @Prop({ required: true })
  summary: string;

  @Prop({ enum: ['completed', 'pending_approval', 'approved', 'rejected'], required: true, index: true })
  status: AuditLogEntryStatus;

  // Set only on 'approved'/'rejected' rows — who decided, distinct from
  // `manager` (who requested).
  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  decidedBy: string | null;

  @Prop({ type: String, default: null })
  decidedByName: string | null;

  // Links an 'approved'/'rejected' row back to the originating
  // 'pending_approval' row's PendingManagerAction id, for the admin UI to
  // group a request with its eventual decision.
  @Prop({ type: String, default: null })
  relatedPendingActionId: string | null;
}

export const AuditLogEntrySchema = SchemaFactory.createForClass(AuditLogEntry);
