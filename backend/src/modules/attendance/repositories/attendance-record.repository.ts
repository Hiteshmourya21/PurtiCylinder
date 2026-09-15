import { AttendanceRecord } from '../schemas/attendance-record.schema';

export type AttendanceRecordRecord = AttendanceRecord & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface AttendanceRecordWithUser extends Omit<AttendanceRecordRecord, 'user'> {
  user: { _id: string; name: string; phone?: string } | string;
}

export interface CreateAttendanceRecordData {
  agencyId: string;
  userId: string;
  clockInAt: Date;
  clockInLocation: { lat: number; lng: number } | null;
}

export interface CloseAttendanceRecordData {
  clockOutAt: Date;
  clockOutLocation: { lat: number; lng: number } | null;
  workingMinutes: number;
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
