import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type AgentHandoverDocument = HydratedDocument<AgentHandover>;

export enum HandoverStatus {
  // Sent by the agent, waiting to be counted.
  SUBMITTED = 'submitted',
  // Counted by an admin. Never changes again.
  SETTLED = 'settled',
}

// One handing-over of cash from an agent to the agency. An agent can have
// several settled ones in a day, but only one waiting.
@Schema({ timestamps: true, minimize: false, collection: 'agent_handovers' })
export class AgentHandover {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  agent: string;

  @Prop({ type: String, enum: HandoverStatus, required: true })
  status: HandoverStatus;

  // The business day (YYYY-MM-DD, India) it was counted on. Null until then.
  @Prop({ type: String, default: null })
  date: string | null;

  // The agent's own count: notes by value ("500": 10), and their sum.
  @Prop({ type: Object, default: {} })
  declaredNotes: Record<string, number>;

  @Prop({ type: Number, default: null })
  declaredCash: number | null;

  @Prop({ type: Date, default: null })
  submittedAt: Date | null;

  // What recorded payments say the agent should have.
  @Prop({ type: Number, default: 0 })
  expectedCash: number;

  // The admin's count.
  @Prop({ type: Object, default: {} })
  countedNotes: Record<string, number>;

  @Prop({ type: Number, default: null })
  countedCash: number | null;

  // Why counted and expected differ. Required when they do.
  @Prop({ type: String, default: null })
  reason: string | null;

  // Empties taken off the truck with this handover, and where they went.
  @Prop({ type: Object, default: {} })
  empties: Record<string, number>;

  @Prop({ type: SchemaTypes.String, ref: 'Warehouse', default: null })
  warehouse: string | null;

  @Prop({ type: SchemaTypes.String, ref: 'User', default: null })
  settledBy: string | null;

  @Prop({ type: Date, default: null })
  settledAt: Date | null;
}

export const AgentHandoverSchema = SchemaFactory.createForClass(AgentHandover);
AgentHandoverSchema.index({ agency: 1, date: -1, settledAt: -1 });
AgentHandoverSchema.index({ agency: 1, agent: 1, settledAt: -1 });
AgentHandoverSchema.index(
  { agency: 1, agent: 1 },
  {
    name: 'one_waiting_per_agent',
    unique: true,
    partialFilterExpression: { status: HandoverStatus.SUBMITTED },
  },
);
