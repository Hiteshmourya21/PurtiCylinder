import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type WarehouseDocument = HydratedDocument<Warehouse>;

@Schema({ timestamps: true })
export class Warehouse {
  @Prop({ type: Types.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop()
  address?: string;

  @Prop({ default: false })
  isDefault: boolean;

  @Prop({ type: Map, of: Number, default: {} })
  filledStock: Map<string, number>;

  @Prop({ type: Map, of: Number, default: {} })
  emptyStock: Map<string, number>;

  @Prop({ default: true })
  isActive: boolean;
}

export const WarehouseSchema = SchemaFactory.createForClass(Warehouse);
