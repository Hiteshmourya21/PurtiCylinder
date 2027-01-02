import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { CylinderMovementType } from '../../../common/enums/ledger.enum';

export type CylinderTransactionDocument = HydratedDocument<CylinderTransaction>;

// Physical movement audit trail between a delivery agent and a consumer.
// Written on every drop (delivery) and pickup (empties collected) —
// including partial deliveries, unlike the old backend which silently
// skipped the ledger entry for partial-delivery status updates.
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class CylinderTransaction {
  // App-generated (see common/identifiers/id-generator.service.ts), not
  // Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'Order', default: null })
  order: string | null;

  @Prop({ enum: CylinderMovementType, required: true })
  type: CylinderMovementType;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  from: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  to: string;

  // Plain Object, not Mongoose Map — see the note on User.cylinderPrices.
  @Prop({ type: Object, required: true })
  cylinders: Record<string, number>;

  // Who said yes to a pickup: the customer, the office, or the agent alone.
  // Null on deliveries, and on pickups from before this existed.
  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  approvedBy: string | null;
}

export const CylinderTransactionSchema = SchemaFactory.createForClass(CylinderTransaction);

// Refill due list: an agency's deliveries over the last year.
CylinderTransactionSchema.index({ agency: 1, type: 1, createdAt: -1 });
