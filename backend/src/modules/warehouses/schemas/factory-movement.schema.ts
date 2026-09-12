import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { FactoryMovementType } from '../../../common/enums/ledger.enum';

export type FactoryMovementDocument = HydratedDocument<FactoryMovement>;

// Records a warehouse's exchange with the external gas-refill factory
// (empties sent out, filled cylinders received back).
@Schema({ timestamps: { createdAt: 'orderedAt', updatedAt: false } })
export class FactoryMovement {
  @Prop({ type: Types.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Warehouse', required: true, index: true })
  warehouse: Types.ObjectId;

  @Prop({ enum: FactoryMovementType, required: true })
  type: FactoryMovementType;

  @Prop({ type: Map, of: Number, required: true })
  quantities: Map<string, number>;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  recordedBy: Types.ObjectId;
}

export const FactoryMovementSchema = SchemaFactory.createForClass(FactoryMovement);
