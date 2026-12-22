import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type AttendanceRecordDocument = HydratedDocument<AttendanceRecord>;

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave';
export type AttendanceSessionSource = 'auto_first_open' | 'manual';
export type ClockOutReason = 'manual' | 'end_of_day' | 'unknown';

// One clock-in/clock-out cycle within a day. A day can have several — an
// agent clocking out for lunch and back in, or clocking out early and
// returning, must not destroy the earlier session's history (see
// premiumModules.md-style product brief, 2026-09-18 attendance redesign).
@Schema({ _id: false, minimize: false })
export class AttendanceSession {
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

  // 'auto_first_open': the day's first session, started automatically when
  // the agent's app opened (see AttendanceService.autoClockIn) — never
  // shown as a manual "Clock In" action. 'manual': every session after
  // that, or the first if auto-clock-in never fired (e.g. Managing Pro
  // just got enabled mid-day).
  @Prop({ enum: ['auto_first_open', 'manual'], required: true })
  source: AttendanceSessionSource;

  @Prop({ type: String, default: null })
  clockOutReason: ClockOutReason | null;
}

export const AttendanceSessionSchema = SchemaFactory.createForClass(AttendanceSession);

// One admin edit to a day's attendance — never a silent overwrite (see
// AttendanceService.correctRecord). Kept as an append-only array on the
// record itself rather than a separate audit collection: small, always
// read together with the record it describes, and there's no cross-record
// query need that would justify its own collection.
@Schema({ _id: false, minimize: false })
export class AttendanceCorrection {
  @Prop({ required: true })
  field: string; // e.g. "sessions.0.clockOutAt", "status"

  @Prop({ type: String, default: null })
  oldValue: string | null;

  @Prop({ type: String, default: null })
  newValue: string | null;

  @Prop({ required: true })
  reason: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  changedBy: string;

  @Prop({ required: true })
  changedAt: Date;
}

export const AttendanceCorrectionSchema = SchemaFactory.createForClass(AttendanceCorrection);

// One document per (agency, user, calendar day) — Managing Pro's attendance
// tracking, redesigned 2026-09-18 from a single clock-in/out pair to
// multiple sessions per day (see `sessions` below) so a manual clock-out
// followed by a later clock-in never destroys the earlier session.
// `status` is computed at first clock-in (late vs. present, comparing
// against the agent's assigned Shift if any) or synthesized by the daily
// auto-absent cron / an admin's mark-leave action, both of which write a
// record with an empty `sessions` array (there was no real punch).
@Schema({ timestamps: true, minimize: false })
export class AttendanceRecord {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.String, ref: 'Agency', required: true })
  agency: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  user: string;

  // Midnight (server-local time, same convention as the rest of this
  // codebase — see backend.md) of the calendar day this record represents.
  // The natural key alongside (agency, user) — at most one record per
  // agent per day, enforced in the service via findForDate.
  @Prop({ required: true })
  date: Date;

  @Prop({ type: [AttendanceSessionSchema], default: () => [] })
  sessions: AttendanceSession[];

  @Prop({ enum: ['present', 'late', 'absent', 'leave'], default: 'present' })
  status: AttendanceStatus;

  // Sum of every closed session's duration for the day — recomputed
  // whenever a session closes, not derived on every read.
  @Prop({ type: Number, default: 0 })
  totalWorkingMinutes: number;

  @Prop({ type: [AttendanceCorrectionSchema], default: () => [] })
  corrections: AttendanceCorrection[];

  // --- Legacy fields (pre-2026-09-18 single clock-in/out shape) ----------
  // No migration script was run (small-scale, pre-launch test data — see
  // superpower/2026-09-18-*-attendance-sessions.md). Existing documents
  // written before this redesign keep these instead of `sessions`; the
  // repository synthesizes a one-session `sessions` array from them at read
  // time (same fallback-at-read pattern AddOnRepository already uses for
  // `AddOn.feature` → `features[]`). Never written to by new code.
  @Prop({ type: Date, default: null })
  clockInAt: Date | null;

  @Prop({ type: Object, default: null })
  clockInLocation: { lat: number; lng: number } | null;

  @Prop({ type: Date, default: null })
  clockOutAt: Date | null;

  @Prop({ type: Object, default: null })
  clockOutLocation: { lat: number; lng: number } | null;
}

export const AttendanceRecordSchema = SchemaFactory.createForClass(AttendanceRecord);

AttendanceRecordSchema.index({ agency: 1, user: 1, date: -1 });
AttendanceRecordSchema.index({ agency: 1, date: -1 });
