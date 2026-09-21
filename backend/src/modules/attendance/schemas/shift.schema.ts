import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type ShiftDocument = HydratedDocument<Shift>;

// A named working-hours window an admin can assign a delivery agent to —
// purely the definition; the assignment itself lives on User.shift (see
// user.schema.ts). Late/absent classification (AttendanceService) compares
// a clock-in against the agent's assigned shift, when one exists; an agent
// with no shift is simply never classified late/absent, only ever
// "present" — matches the "smallest useful version" pattern the rest of
// Managing Pro follows.
@Schema({ timestamps: true, minimize: false })
export class Shift {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ required: true, trim: true })
  name: string;

  // "HH:mm", 24-hour, agency-local time — no timezone modeling anywhere
  // else in this codebase either (see backend.md), so this stays consistent.
  @Prop({ required: true })
  startTime: string;

  @Prop({ required: true })
  endTime: string;

  // Minutes after startTime before a clock-in counts as "late" — absorbs
  // normal commute variance without every agency needing to hand-tune it.
  @Prop({ default: 15 })
  graceMinutes: number;

  // Disabling a shift blocks new assignments (AttendanceService.assignShift)
  // without touching historical attendance classification — agents already
  // assigned keep their shift until an admin explicitly changes it.
  @Prop({ default: true })
  isActive: boolean;
}

export const ShiftSchema = SchemaFactory.createForClass(Shift);
