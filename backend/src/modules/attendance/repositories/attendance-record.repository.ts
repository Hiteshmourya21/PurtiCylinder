import {
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
} from '../schemas/attendance-record.schema';

export type AttendanceRecordRecord = AttendanceRecord & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface AttendanceRecordWithUser extends Omit<AttendanceRecordRecord, 'user'> {
  user: { _id: string; name: string; phone?: string } | string;
}

export interface CreateDayRecordData {
  agencyId: string;
  userId: string;
  date: Date; // midnight
  status: AttendanceStatus;
  /** Non-empty for a real clock-in (present/late); empty for a synthesized absent/leave record. */
  sessions: AttendanceSession[];
}

export interface AttendanceRecordFilters {
  userId?: string;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

export interface AttendanceRecordRepository {
  /** Removes where this person punched in and out. Days and hours stay. */
  clearLocations(agencyId: string, userId: string): Promise<void>;
  /** The one record for this agency+user+calendar day, if any — the natural key the whole session model is built around. */
  findForDate(agencyId: string, userId: string, date: Date): Promise<AttendanceRecordRecord | null>;
  /** Everybody's record of one day, without where they were. */
  listForDate(agencyId: string, date: Date): Promise<AttendanceRecordRecord[]>;
  /** One empty 'absent' record for each of them. */
  createAbsences(agencyId: string, userIds: string[], date: Date): Promise<void>;
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateDayRecordData): Promise<AttendanceRecordRecord>;
  /** Appends one session to an existing day record (its `sessions` array must currently have no open session — the service enforces this, not the repository). */
  pushSession(id: string, session: AttendanceSession): Promise<AttendanceRecordRecord>;
  /** Closes the last (open) session and adds its duration to `totalWorkingMinutes`. */
  closeLastSession(
    id: string,
    data: {
      clockOutAt: Date;
      clockOutLocation: { lat: number; lng: number } | null;
      clockOutReason: 'manual';
    },
  ): Promise<AttendanceRecordRecord>;
  /** Applies a partial field patch plus one audit entry — see AttendanceService.correctRecord. Never a silent overwrite. */
  applyCorrection(
    id: string,
    patch: Partial<Pick<AttendanceRecord, 'sessions' | 'status' | 'totalWorkingMinutes'>>,
    correction: AttendanceCorrection,
  ): Promise<AttendanceRecordRecord | null>;
  findById(id: string): Promise<AttendanceRecordRecord | null>;
  /** Plain field patch, no audit entry — for system-driven writes (e.g. opening the day's first real session on top of a synthesized placeholder record). Admin edits go through `applyCorrection` instead. */
  update(
    id: string,
    patch: Partial<Pick<AttendanceRecord, 'sessions' | 'status' | 'totalWorkingMinutes'>>,
  ): Promise<AttendanceRecordRecord>;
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
  /** Every day in [from, to] for one user, ascending — the calendar/heatmap's own data source. */
  listForCalendar(agencyId: string, userId: string, from: Date, to: Date): Promise<AttendanceRecordRecord[]>;
}

export const ATTENDANCE_RECORD_REPOSITORY = Symbol('ATTENDANCE_RECORD_REPOSITORY');
