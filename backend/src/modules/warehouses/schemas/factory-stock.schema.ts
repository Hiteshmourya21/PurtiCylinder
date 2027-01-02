import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FactoryStockDocument = HydratedDocument<FactoryStock>;

// The agency's cylinders that are at the factory now: sent for refill, or
// faulty, and not back yet. For the whole agency, because what one warehouse
// sends can come back to another.
@Schema({ timestamps: true, minimize: false, collection: 'factory_stock' })
export class FactoryStock {
  // The agency's own id: there can only ever be one.
  @Prop({ type: String })
  _id: string;

  // The same id again, as on every other record, so that cleaning up by agency finds it.
  @Prop({ required: true, type: String, ref: 'Agency' })
  agency: string;

  @Prop({ type: Object, default: () => ({}) })
  quantities: Record<string, number>;
}

export const FactoryStockSchema = SchemaFactory.createForClass(FactoryStock);
