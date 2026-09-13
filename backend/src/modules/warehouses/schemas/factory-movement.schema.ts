import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { FactoryMovementType } from '../../../common/enums/ledger.enum';

export type FactoryMovementDocument = HydratedDocument<FactoryMovement>;

// The full warehouse stock-movement audit trail — every adjustStock() call
// anywhere in the app writes one of these alongside the actual stock change
// (see WarehousesService.adjustStock). Covers factory exchanges, transfers,
// order dispatch/return, and manual corrections.
// minimize: false — a movement that only touches filled (or only empty)
// stock legitimately leaves the other side as {}; without this Mongoose
// would silently drop that empty-object field on save (see User's schema note).
@Schema({ timestamps: { createdAt: 'orderedAt', updatedAt: false }, minimize: false })
export class FactoryMovement {
  // type: SchemaTypes.ObjectId, not Types.ObjectId — see User.agency's note.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Warehouse', required: true, index: true })
  warehouse: Types.ObjectId;

  @Prop({ enum: FactoryMovementType, required: true })
  type: FactoryMovementType;

  // Signed deltas actually applied to the warehouse (positive = added,
  // negative = removed) — split by filled/empty since one movement (e.g. a
  // transfer) can touch both at once. Plain Object, not Mongoose Map — see
  // the note on User.cylinderPrices.
  @Prop({ type: Object, default: () => ({}) })
  filledChange: Record<string, number>;

  @Prop({ type: Object, default: () => ({}) })
  emptyChange: Record<string, number>;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  recordedBy: Types.ObjectId;

  // The other warehouse in a transfer.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Warehouse', default: null })
  relatedWarehouse: Types.ObjectId | null;

  // The order that caused an ORDER_DISPATCH / ORDER_RETURN movement.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Order', default: null })
  relatedOrder: Types.ObjectId | null;

  // The delivery agent involved in an ORDER_DISPATCH / ORDER_RETURN.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', default: null })
  relatedAgent: Types.ObjectId | null;

  @Prop()
  note?: string;
}

export const FactoryMovementSchema = SchemaFactory.createForClass(FactoryMovement);
