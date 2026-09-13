import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type WarehouseDocument = HydratedDocument<Warehouse>;

// minimize: false — see the note on User's schema: a brand-new warehouse's
// filledStock/emptyStock start as {} and Mongoose silently drops empty-object
// fields on save unless this is set, turning them into `undefined` forever.
@Schema({ timestamps: true, minimize: false })
export class Warehouse {
  // type: SchemaTypes.ObjectId, not Types.ObjectId — see User.agency's note.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop()
  address?: string;

  @Prop({ default: false })
  isDefault: boolean;

  // Plain Object, not Mongoose Map — see the note on User.cylinderPrices for
  // why (decimal cylinder-type keys like "14.2" break Mongoose's Map type).
  @Prop({ type: Object, default: () => ({}) })
  filledStock: Record<string, number>;

  @Prop({ type: Object, default: () => ({}) })
  emptyStock: Record<string, number>;

  @Prop({ default: true })
  isActive: boolean;
}

export const WarehouseSchema = SchemaFactory.createForClass(Warehouse);
