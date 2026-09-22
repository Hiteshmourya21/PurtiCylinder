import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';

export type PendingManagerActionDocument = HydratedDocument<PendingManagerAction>;

export type PendingManagerActionStatus = 'pending' | 'approved' | 'rejected';

// What kind of record `targetId` points at — free string (not an enum) for
// the same reason InsightAction's relatedEntityType is free: new action
// types shouldn't need a schema migration.
export type PendingManagerActionTargetType = 'order' | 'warehouse' | 'inventory-adjustment' | 'user';

/**
 * A manager-initiated action gated behind 2-step verification, waiting on
 * (or already decided by) an admin. `payload` holds exactly what the
 * originating service method needs to replay the action on approval — see
 * ManagerApprovalsService's replay dispatch table, keyed by `permission`
 * (+`payload.warehouseActionType` for the one permission — adjustWarehouseInventory
 * — that covers three distinct underlying methods).
 */
@Schema({ timestamps: true, minimize: false })
export class PendingManagerAction {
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

  // Human-readable one-liner for the admin approval list, e.g. "Cancel
  // order #A1B2C3 for Hitesh Mourya".
  @Prop({ required: true })
  summary: string;

  // Exact args needed to replay the original service call — see the
  // class-level comment. Never Mongoose Map (dynamic/dotted keys possible
  // inside, e.g. cylinder-type quantity maps) — same `type: Object` idiom
  // as User.managerPermissions/cylinderPrices.
  @Prop({ type: Object, required: true })
  payload: Record<string, unknown>;

  @Prop({ enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true })
  status: PendingManagerActionStatus;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  decidedBy: string | null;

  @Prop({ type: String, default: null })
  decidedByName: string | null;

  @Prop({ type: Date, default: null })
  decidedAt: Date | null;

  @Prop({ type: String, default: null })
  rejectionReason: string | null;
}

export const PendingManagerActionSchema = SchemaFactory.createForClass(PendingManagerAction);
