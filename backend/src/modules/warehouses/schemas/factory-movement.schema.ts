import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { FactoryMovementType } from '../../../common/enums/ledger.enum';

export type FactoryMovementDocument = HydratedDocument<FactoryMovement>;

@Schema({ _id: false })
export class FactoryCost {
  // The one-time price of the cylinders themselves.
  @Prop({ type: Number, default: 0 })
  cylinders: number;

  @Prop({ type: Number, default: 0 })
  gas: number;

  // Transport, loading and the like.
  @Prop({ type: Number, default: 0 })
  other: number;
}

export const FactoryCostSchema = SchemaFactory.createForClass(FactoryCost);

// The full warehouse stock-movement audit trail — every adjustStock() call
// anywhere in the app writes one of these alongside the actual stock change
// (see WarehousesService.adjustStock). Covers factory exchanges, transfers,
// order dispatch/return, and manual corrections.
// minimize: false — a movement that only touches filled (or only empty)
// stock legitimately leaves the other side as {}; without this Mongoose
// would silently drop that empty-object field on save (see User's schema note).
@Schema({ timestamps: { createdAt: 'orderedAt', updatedAt: false }, minimize: false })
export class FactoryMovement {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'Warehouse', required: true, index: true })
  warehouse: string;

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

  @Prop({ type: Object, default: () => ({}) })
  faultyChange: Record<string, number>;

  // What this did to the agency's cylinders at the factory (see FactoryStock).
  @Prop({ type: Object, default: () => ({}) })
  factoryChange: Record<string, number>;

  // Money paid to the factory with this movement. Null when none was entered.
  @Prop({ type: FactoryCostSchema, default: null })
  cost: FactoryCost | null;

  // Money the factory paid back for cylinders given back.
  @Prop({ type: Number, default: null })
  refund: number | null;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  recordedBy: string;

  // The other warehouse in a transfer.
  @Prop({ type: SchemaTypes.String, ref: 'Warehouse', default: null })
  relatedWarehouse: string | null;

  // The order that caused an ORDER_DISPATCH / ORDER_RETURN movement.
  @Prop({ type: SchemaTypes.String, ref: 'Order', default: null })
  relatedOrder: string | null;

  // The delivery agent involved in an ORDER_DISPATCH / ORDER_RETURN.
  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  relatedAgent: string | null;

  @Prop()
  note?: string;
}

export const FactoryMovementSchema = SchemaFactory.createForClass(FactoryMovement);
FactoryMovementSchema.index({ agency: 1, orderedAt: -1 });
