import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type AttendanceRecordDocument = HydratedDocument<AttendanceRecord>;

// One clock-in/clock-out cycle for a delivery agent — Managing Pro's
// attendance tracking. `clockOutAt` is null while the shift is still open;
// at most one open record per user at a time (enforced in the service, not
// the schema — see AttendanceService.clockIn). Deliberately no late/
// absent/leave classification yet (see backend.md-style module docs, or
// premiumModules.md's Managing Pro section) — P0 is raw punches only.
@Schema({ timestamps: true, minimize: false })
export class AttendanceRecord {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true, index: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true, index: true })
  user: string;

  @Prop({ required: true })
  clockInAt: Date;

  // Best-effort, opt-in — never blocks a clock-in/out if unavailable. Not
  // continuous tracking (see LocationSharingToggle for that); a single
  // point captured at the moment of each punch, same shape as everywhere
  // else in this codebase ({lat,lng}).
  @Prop({ type: Object, default: null })
  clockInLocation: { lat: number; lng: number } | null;

  @Prop({ type: Date, default: null })
  clockOutAt: Date | null;

  @Prop({ type: Object, default: null })
  clockOutLocation: { lat: number; lng: number } | null;

  // Computed once at clock-out, not derived on every read.
  @Prop({ type: Number, default: null })
  workingMinutes: number | null;
}

export const AttendanceRecordSchema = SchemaFactory.createForClass(AttendanceRecord);
