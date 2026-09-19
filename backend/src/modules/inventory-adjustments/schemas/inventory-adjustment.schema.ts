import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type InventoryAdjustmentDocument = HydratedDocument<InventoryAdjustment>;

export type InventoryAdjustmentTargetType = 'agent' | 'customer';
export type InventoryStockType = 'filled' | 'empty';

// One line per cylinder type actually changed by an adjustment — the full
// before/after audit, not just the net delta, so a discrepancy is always
// explainable after the fact (see §18 of the Delivery/Managing/Intelligence
// Pro expansion brief, 2026-09-18).
@Schema({ _id: false })
export class InventoryAdjustmentLine {
  @Prop({ required: true })
  cylinderType: string;

  @Prop({ enum: ['filled', 'empty'], required: true })
  stockType: InventoryStockType;

  @Prop({ required: true })
  quantityBefore: number;

  @Prop({ required: true })
  delta: number;

  @Prop({ required: true })
  quantityAfter: number;
}

export const InventoryAdjustmentLineSchema = SchemaFactory.createForClass(InventoryAdjustmentLine);

// Admin manual correction to a delivery agent's truck or a customer's home
// inventory (User.filledInventory/emptyInventory — see user.schema.ts).
// Deliberately its own collection, not reused from FactoryMovement:
// FactoryMovement.warehouseId is required and the whole model is
// warehouse-scoped, but a truck/customer adjustment's primary subject is a
// User, with a warehouse only optionally involved as the offsetting side of
// a transfer (see InventoryAdjustmentsService.adjust). Before this,
// UsersService.setInventory had ZERO audit trail anywhere it was called —
// this is the first.
@Schema({ timestamps: { createdAt: true, updatedAt: false }, minimize: false })
export class InventoryAdjustment {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ enum: ['agent', 'customer'], required: true })
  targetType: InventoryAdjustmentTargetType;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  target: string;

  // Set only when this adjustment also offset a warehouse's stock (the
  // "adjust warehouse inventory" checkbox) — null means the target's
  // inventory changed with no corresponding warehouse-side effect, which
  // the UI explicitly warns is a real possibility before letting it happen.
  @Prop({ type: SchemaTypes.String, ref: 'Warehouse', default: null })
  warehouse: string | null;

  @Prop({ type: [InventoryAdjustmentLineSchema], required: true })
  changes: InventoryAdjustmentLine[];

  @Prop({ required: true })
  reason: string;

  @Prop({ default: false })
  adjustWarehouse: boolean;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  performedBy: string;
}

export const InventoryAdjustmentSchema = SchemaFactory.createForClass(InventoryAdjustment);
