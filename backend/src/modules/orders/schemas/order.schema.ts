import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../../common/enums/order-status.enum';

export type OrderDocument = HydratedDocument<Order>;

export class PaymentHistoryEntry {
  @Prop({ required: true })
  amount: number;

  @Prop({ enum: PaymentMethod, required: true })
  method: PaymentMethod;

  @Prop()
  receiptNumber?: string;

  @Prop({ default: () => new Date() })
  collectedAt: Date;
}

@Schema({ timestamps: true })
export class Order {
  @Prop({ type: Types.ObjectId, ref: 'Agency', required: true, index: true })
  agency: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  consumer: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null, index: true })
  deliveryAgent: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Warehouse', required: true })
  sourceWarehouse: Types.ObjectId;

  // Remaining quantity to be delivered per cylinder type.
  @Prop({ type: Map, of: Number, required: true })
  quantity: Map<string, number>;

  // Snapshot of what was originally ordered (used to compute delivered amounts).
  @Prop({ type: Map, of: Number, required: true })
  originQuantity: Map<string, number>;

  @Prop({ required: true })
  totalAmount: number;

  @Prop({ default: 0 })
  amountCollected: number;

  @Prop({ default: 0 })
  amountRemaining: number;

  @Prop({ type: [PaymentHistoryEntry], default: [] })
  paymentHistory: PaymentHistoryEntry[];

  @Prop({ enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Prop({ enum: PaymentStatus, default: PaymentStatus.UNPAID })
  paymentStatus: PaymentStatus;

  @Prop({ default: false })
  isDone: boolean;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
