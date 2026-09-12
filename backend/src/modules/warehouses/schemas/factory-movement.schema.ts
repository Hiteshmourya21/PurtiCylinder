import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { FactoryMovementType } from '../../../common/enums/ledger.enum';

export type FactoryMovementDocument = HydratedDocument<FactoryMovement>;

// Records a warehouse's exchange with the external gas-refill factory
// (empties sent out, filled cylinders received back).
@Schema({ timestamps: { createdAt: 'orderedAt', updatedAt: false } })
export class FactoryMovement {
  // type: SchemaTypes.ObjectId, not Types.ObjectId — see User.agency's note.
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Warehouse', required: true, index: true })
  warehouse: Types.ObjectId;

  @Prop({ enum: FactoryMovementType, required: true })
  type: FactoryMovementType;

  // Plain Object, not Mongoose Map — see the note on User.cylinderPrices.
  @Prop({ type: Object, required: true })
  quantities: Record<string, number>;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  recordedBy: Types.ObjectId;
}

export const FactoryMovementSchema = SchemaFactory.createForClass(FactoryMovement);
