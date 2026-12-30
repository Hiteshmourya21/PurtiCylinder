import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type WarehouseDocument = HydratedDocument<Warehouse>;

// minimize: false — see the note on User's schema: a brand-new warehouse's
// filledStock/emptyStock start as {} and Mongoose silently drops empty-object
// fields on save unless this is set, turning them into `undefined` forever.
@Schema({ timestamps: true, minimize: false })
export class Warehouse {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId — see backend.md's "Human-Readable String IDs".
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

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

  // Taken back from customers. Never counted as filled or empty.
  @Prop({ type: Object, default: () => ({}) })
  faultyStock: Record<string, number>;

  @Prop({ default: true })
  isActive: boolean;
}

export const WarehouseSchema = SchemaFactory.createForClass(Warehouse);
