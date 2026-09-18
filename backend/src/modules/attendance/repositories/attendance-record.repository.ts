import { AttendanceRecord, AttendanceStatus } from '../schemas/attendance-record.schema';

export type AttendanceRecordRecord = AttendanceRecord & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface AttendanceRecordWithUser extends Omit<AttendanceRecordRecord, 'user'> {
  user: { _id: string; name: string; phone?: string } | string;
}

export interface CreateAttendanceRecordData {
  agencyId: string;
  userId: string;
  clockInAt: Date;
  clockInLocation: { lat: number; lng: number } | null;
  status: AttendanceStatus;
}

export interface CloseAttendanceRecordData {
  clockOutAt: Date;
  clockOutLocation: { lat: number; lng: number } | null;
  workingMinutes: number;
}

/** A record with no real punch — the daily auto-absent cron, or an admin marking a day as leave. */
export interface CreateStatusOnlyRecordData {
  agencyId: string;
  userId: string;
  date: Date; // midnight of the day this record represents
  status: Extract<AttendanceStatus, 'absent' | 'leave'>;
}

export interface AttendanceRecordFilters {
  userId?: string;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

export interface AttendanceRecordRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  clockIn(data: CreateAttendanceRecordData): Promise<AttendanceRecordRecord>;
  clockOut(id: string, data: CloseAttendanceRecordData): Promise<AttendanceRecordRecord | null>;
  /** The one open (clockOutAt: null) record for this user, if any — a clock-in refuses to create a second one while this exists. */
  findOpenForUser(agencyId: string, userId: string): Promise<AttendanceRecordRecord | null>;
  /** Any record (real or synthetic) already covering this calendar day — the auto-absent cron and mark-leave both check this first so a day is never double-recorded. */
  findForDay(
    agencyId: string,
    userId: string,
    dayStart: Date,
    dayEnd: Date,
  ): Promise<AttendanceRecordRecord | null>;
  createStatusOnlyRecord(data: CreateStatusOnlyRecordData): Promise<AttendanceRecordRecord>;
  /** Own history — no `user` populate needed, the caller already knows who they are. */
  listForUser(
    agencyId: string,
    userId: string,
    opts: { page: number; limit: number },
  ): Promise<{ data: AttendanceRecordRecord[]; total: number }>;
  /** Admin view across agents — `user` populated (name/phone). */
  listForAgency(
    agencyId: string,
    filters: AttendanceRecordFilters,
  ): Promise<{ data: AttendanceRecordWithUser[]; total: number }>;
}

export const ATTENDANCE_RECORD_REPOSITORY = Symbol('ATTENDANCE_RECORD_REPOSITORY');
