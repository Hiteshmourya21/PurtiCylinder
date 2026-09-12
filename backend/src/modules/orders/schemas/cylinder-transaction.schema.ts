import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CylinderMovementType } from '../../../common/enums/ledger.enum';

export type CylinderTransactionDocument = HydratedDocument<CylinderTransaction>;

// Physical movement audit trail between a delivery agent and a consumer.
// Written on every drop (delivery) and pickup (empties collected) —
// including partial deliveries, unlike the old backend which silently
// skipped the ledger entry for partial-delivery status updates.
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class CylinderTransaction {
  @Prop({ type: Types.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Order', default: null })
  order: Types.ObjectId | null;

  @Prop({ enum: CylinderMovementType, required: true })
  type: CylinderMovementType;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  from: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  to: Types.ObjectId;

  @Prop({ type: Map, of: Number, required: true })
  cylinders: Map<string, number>;
}

export const CylinderTransactionSchema = SchemaFactory.createForClass(CylinderTransaction);
