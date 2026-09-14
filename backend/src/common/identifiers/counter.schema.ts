import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CounterDocument = HydratedDocument<Counter>;

// Backs IdGeneratorService's per-scope sequence numbers (see id-generator.service.ts).
// _id is the scope key itself (e.g. "purti-o", "global:agency") — one document
// per (agency, entity-type) pair, or per platform-level entity type.
@Schema({ collection: 'counters' })
export class Counter {
  @Prop({ type: String })
  _id: string;

  @Prop({ default: 0 })
  seq: number;
}

export const CounterSchema = SchemaFactory.createForClass(Counter);
