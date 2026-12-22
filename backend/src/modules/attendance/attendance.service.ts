import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { Role } from '../../common/enums/role.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import {
  ATTENDANCE_RECORD_REPOSITORY,
  AttendanceRecordFilters,
  AttendanceRecordRepository,
} from './repositories/attendance-record.repository';
import { SHIFT_REPOSITORY, ShiftRepository } from './repositories/shift.repository';
import {
  AGENT_ACTIVITY_EVENT_REPOSITORY,
  AgentActivityEventRepository,
  CreateActivityEventData,
} from './repositories/agent-activity-event.repository';
import {
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
} from './schemas/attendance-record.schema';
import { AgentActivityEventType } from './schemas/agent-activity-event.schema';
import { computeAppActiveMinutes, computeInactivityGaps } from './lib/activity-calculations';

export interface GeoPoint {
  lat: number;
  lng: number;
}

// Local-server-time comparison, same as PerformanceTargetsService's
// currentPeriodRange — no timezone modeling anywhere else in this codebase
// either, so this stays consistent.
function computeClockInStatus(
  clockInAt: Date,
  shiftStartTime: string,
  graceMinutes: number,
): AttendanceStatus {
  const [hours, minutes] = shiftStartTime.split(':').map(Number);
  const deadline = new Date(clockInAt);
  deadline.setHours(hours, minutes + graceMinutes, 0, 0);
  return clockInAt.getTime() > deadline.getTime() ? 'late' : 'present';
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function hasOpenSession(sessions: AttendanceSession[]): boolean {
  const last = sessions[sessions.length - 1];
  return !!last && last.clockOutAt == null;
}

function sumWorkingMinutes(sessions: AttendanceSession[]): number {
  return sessions.reduce(
    (sum, s) =>
      sum + (s.clockOutAt ? Math.round((s.clockOutAt.getTime() - s.clockInAt.getTime()) / 60_000) : 0),
    0,
  );
}

@Injectable()
export class AttendanceService {
  constructor(
    @Inject(ATTENDANCE_RECORD_REPOSITORY) private readonly records: AttendanceRecordRepository,
    @Inject(SHIFT_REPOSITORY) private readonly shifts: ShiftRepository,
    @Inject(AGENT_ACTIVITY_EVENT_REPOSITORY) private readonly activityEvents: AgentActivityEventRepository,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
  ) {}

  /** Account deletion. Not gated: the data exists even if the add-on has ended. */
  async erasePersonalData(agencyId: string, userId: string): Promise<void> {
    await this.records.clearLocations(agencyId, userId);
    await this.activityEvents.deleteForUser(agencyId, userId);
  }

  // Real (not just UI-hidden) gate — same discipline as Delivery Pro's own
  // gate on its endpoints.
  private async assertManagingProEnabled(agencyId: string): Promise<void> {
    const hasManagingPro = await this.agenciesService.hasFeature(agencyId, 'managingPro');
    if (!hasManagingPro) {
      throw new ConflictAppException(
        'MANAGING_PRO_NOT_ON_PLAN',
        'Managing Pro is not enabled for your agency. Ask your admin to add the Managing Pro add-on.',
      );
    }
  }

  private async computeStatusForNewSession(userId: string, clockInAt: Date): Promise<AttendanceStatus> {
    const user = await this.usersService.findByIdOrThrow(userId);
    if (!user.shift) return 'present';
    const shift = await this.shifts.findById(user.shift);
    if (!shift) return 'present';
    return computeClockInStatus(clockInAt, shift.startTime, shift.graceMinutes);
  }

  /**
   * Called once per app open (see DeliveryShell's mount effect) — idempotent
   * by design. Only ever starts the day's FIRST session; a manual
   * clock-out's closed session is never reopened by this, only by an
   * explicit `manualClockIn`. See the 2026-09-18 attendance-redesign brief
   * §4/§5 for the exact state machine this implements.
   */
  async autoClockIn(agencyId: string, userId: string, location: GeoPoint | null) {
    await this.assertManagingProEnabled(agencyId);
    const today = startOfDay(new Date());
    const record = await this.records.findForDate(agencyId, userId, today);

    if (record && record.sessions.length > 0) {
      // Either already working (open session) or already clocked out at
      // least once today (closed session, requires an explicit manual
      // clock-in to resume) — either way, auto-clock-in does nothing.
      return record;
    }

    const clockInAt = new Date();
    const status = await this.computeStatusForNewSession(userId, clockInAt);
    const session: AttendanceSession = {
      clockInAt,
      clockInLocation: location,
      clockOutAt: null,
      clockOutLocation: null,
      source: 'auto_first_open',
      clockOutReason: null,
    };

    if (!record) {
      return this.records.create({ agencyId, userId, date: today, status, sessions: [session] });
    }
    // A placeholder record already exists for today (e.g. an admin marked
    // it "leave" or the absent cron already ran) but has no real session
    // yet — the agent actually showing up overrides that.
    return this.records.update(record._id, { sessions: [session], status });
  }

  /** Explicit clock-in — the only way to start a session after a manual clock-out (see §5). */
  async manualClockIn(agencyId: string, userId: string, location: GeoPoint | null) {
    await this.assertManagingProEnabled(agencyId);
    const today = startOfDay(new Date());
    const record = await this.records.findForDate(agencyId, userId, today);
    if (record && hasOpenSession(record.sessions)) {
      throw new ConflictAppException('ALREADY_CLOCKED_IN', 'You are already clocked in.');
    }

    const clockInAt = new Date();
    const session: AttendanceSession = {
      clockInAt,
      clockInLocation: location,
      clockOutAt: null,
      clockOutLocation: null,
      source: 'manual',
      clockOutReason: null,
    };

    if (!record) {
      const status = await this.computeStatusForNewSession(userId, clockInAt);
      return this.records.create({ agencyId, userId, date: today, status, sessions: [session] });
    }
    if (record.sessions.length === 0) {
      const status = await this.computeStatusForNewSession(userId, clockInAt);
      return this.records.update(record._id, { sessions: [session], status });
    }
    return this.records.pushSession(record._id, session);
  }

  async manualClockOut(agencyId: string, userId: string, location: GeoPoint | null) {
    await this.assertManagingProEnabled(agencyId);
    const today = startOfDay(new Date());
    const record = await this.records.findForDate(agencyId, userId, today);
    if (!record || !hasOpenSession(record.sessions)) {
      throw new ConflictAppException('NOT_CLOCKED_IN', 'You are not currently clocked in.');
    }
    return this.records.closeLastSession(record._id, {
      clockOutAt: new Date(),
      clockOutLocation: location,
      clockOutReason: 'manual',
    });
  }

  async getStatus(agencyId: string, userId: string) {
    const today = startOfDay(new Date());
    const record = await this.records.findForDate(agencyId, userId, today);
    const open = record && hasOpenSession(record.sessions);
    const lastSession = record?.sessions[record.sessions.length - 1];
    // True once the agent has manually clocked out at least once today —
    // the ONLY case the frontend should show a manual "Clock In" button
    // (the day's first session is always automatic, see autoClockIn).
    const canManuallyClockIn = !!record && !open && record.sessions.length > 0;
    return {
      clockedIn: !!open,
      since: open ? lastSession!.clockInAt : null,
      canManuallyClockIn,
      sessionCount: record?.sessions.length ?? 0,
      totalWorkingMinutes: record?.totalWorkingMinutes ?? 0,
    };
  }

  /** The ids of everybody who is clocked in right now. */
  async listClockedIn(agencyId: string): Promise<Set<string>> {
    const records = await this.records.listForDate(agencyId, new Date());
    return new Set(records.filter((r) => hasOpenSession(r.sessions)).map((r) => r.user));
  }

  listForUser(agencyId: string, userId: string, opts: { page?: number; limit?: number }) {
    const page = opts.page ?? 1;
    const limit = Math.min(opts.limit ?? 20, 100);
    return this.records.listForUser(agencyId, userId, { page, limit }).then(({ data, total }) => ({
      data,
      total,
      page,
      limit,
    }));
  }

  listForAgency(agencyId: string, filters: AttendanceRecordFilters) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    return this.records
      .listForAgency(agencyId, filters)
      .then(({ data, total }) => ({ data, total, page, limit }));
  }

  /**
   * Admin marks a specific calendar day as leave for an agent — no
   * request/approval workflow (deliberately, matches the "smallest useful
   * version" pattern the rest of Managing Pro follows). Refuses to overwrite
   * a day that already has a real session recorded.
   */
  async markLeave(agencyId: string, userId: string, date: Date) {
    await this.assertManagingProEnabled(agencyId);
    await this.usersService.findByIdScopedOrThrow(userId, agencyId);
    const dayStart = startOfDay(date);
    const existing = await this.records.findForDate(agencyId, userId, dayStart);
    if (existing && existing.sessions.length > 0) {
      throw new ConflictAppException(
        'ATTENDANCE_ALREADY_RECORDED',
        'This day already has an attendance record.',
      );
    }
    if (existing) return this.records.update(existing._id, { status: 'leave', sessions: [] });
    return this.records.create({ agencyId, userId, date: dayStart, status: 'leave', sessions: [] });
  }

  /**
   * The daily auto-absent cron's per-agency worklist — every delivery agent
   * with a shift assigned who has no attendance record at all for `date`
   * gets one synthesized with status 'absent'. Agents with no shift are
   * never auto-marked (there's no expectation to have shown up against).
   */
  async markAbsentees(agencyId: string, date: Date): Promise<number> {
    const agents = await this.usersService
      .listByAgency(agencyId, Role.DELIVERY_AGENT)
      .then((users) => users.filter((u) => u.shift));
    if (agents.length === 0) return 0;

    const dayStart = startOfDay(date);
    const present = new Set((await this.records.listForDate(agencyId, dayStart)).map((r) => r.user));
    const missing = agents.map((agent) => agent._id).filter((id) => !present.has(id));
    await this.records.createAbsences(agencyId, missing, dayStart);
    return missing.length;
  }

  /**
   * Admin correction — replaces the day's sessions/status wholesale rather
   * than surgical per-field patching (simpler and still fully auditable: the
   * diff is recorded either way). Every call requires a reason; nothing is
   * ever silently overwritten. See §13 of the attendance-redesign brief.
   */
  async correctRecord(
    agencyId: string,
    recordId: string,
    changedBy: string,
    patch: { sessions?: AttendanceSession[]; status?: AttendanceStatus },
    reason: string,
  ) {
    await this.assertManagingProEnabled(agencyId);
    if (!reason.trim())
      throw new ConflictAppException('REASON_REQUIRED', 'A reason is required for this correction.');
    const existing = await this.records.findById(recordId);
    if (!existing)
      throw new NotFoundAppException('ATTENDANCE_RECORD_NOT_FOUND', 'Attendance record not found.');
    assertSameAgency(existing.agency, agencyId, 'ATTENDANCE_RECORD_NOT_IN_AGENCY');

    const changedAt = new Date();
    const corrections: AttendanceCorrection[] = [];
    const updatePatch: Partial<Pick<AttendanceRecord, 'sessions' | 'status' | 'totalWorkingMinutes'>> = {};

    if (patch.sessions) {
      corrections.push({
        field: 'sessions',
        oldValue: JSON.stringify(existing.sessions),
        newValue: JSON.stringify(patch.sessions),
        reason,
        changedBy,
        changedAt,
      });
      updatePatch.sessions = patch.sessions;
      updatePatch.totalWorkingMinutes = sumWorkingMinutes(patch.sessions);
    }
    if (patch.status && patch.status !== existing.status) {
      corrections.push({
        field: 'status',
        oldValue: existing.status,
        newValue: patch.status,
        reason,
        changedBy,
        changedAt,
      });
      updatePatch.status = patch.status;
    }
    if (corrections.length === 0) return existing;

    for (const correction of corrections) {
      // Applied one at a time so each shows up as its own audit entry even
      // though they land in the same request — findByIdAndUpdate's $push
      // only takes one array-append shape per call cleanly.
      await this.records.applyCorrection(recordId, updatePatch, correction);
    }
    return this.records.findById(recordId);
  }

  /** The calendar/heatmap's own data source — see §12. */
  async getCalendar(agencyId: string, userId: string, from: Date, to: Date) {
    await this.assertManagingProEnabled(agencyId);
    const records = await this.records.listForCalendar(agencyId, userId, from, to);
    return records.map((r) => ({
      date: r.date,
      status: r.status,
      totalWorkingMinutes: r.totalWorkingMinutes,
      sessionCount: r.sessions.length,
    }));
  }

  // --- Activity events (app foreground/background, navigation) -----------

  /** Best-effort telemetry — silently no-ops when Managing Pro isn't on, never blocks/errors the caller for it. */
  async logActivityEvents(
    agencyId: string,
    userId: string,
    events: { type: AgentActivityEventType; at: string; relatedOrderId?: string }[],
  ) {
    const enabled = await this.agenciesService.hasFeature(agencyId, 'managingPro');
    if (!enabled) return;
    const data: CreateActivityEventData[] = events.map((e) => ({
      agencyId,
      userId,
      type: e.type,
      at: new Date(e.at),
      relatedOrderId: e.relatedOrderId ?? null,
    }));
    await this.activityEvents.createMany(data);
  }

  /**
   * Today's (or `date`'s) full activity timeline for one agent — sessions
   * and activity events merged and chronologically sorted, plus app-active
   * minutes and evidence-based inactivity gaps. Powers the admin's
   * "today's activity" view (§11).
   */
  async getActivityTimeline(agencyId: string, userId: string, date: Date) {
    await this.assertManagingProEnabled(agencyId);
    const dayStart = startOfDay(date);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const [record, events] = await Promise.all([
      this.records.findForDate(agencyId, userId, dayStart),
      this.activityEvents.listForUserInRange(agencyId, userId, dayStart, dayEnd),
    ]);

    const sessions = record?.sessions ?? [];
    const now = new Date();
    const appActiveMinutes = computeAppActiveMinutes(events, dayStart, now < dayEnd ? now : dayEnd);

    const gaps = sessions.flatMap((session) =>
      computeInactivityGaps(session.clockInAt, session.clockOutAt ?? (now < dayEnd ? now : dayEnd), events),
    );

    return {
      date: dayStart,
      status: record?.status ?? null,
      sessions,
      totalWorkingMinutes: record?.totalWorkingMinutes ?? 0,
      appActiveMinutes,
      events,
      inactivityGaps: gaps,
    };
  }

  // --- Shifts ------------------------------------------------------------

  async createShift(
    agencyId: string,
    data: { name: string; startTime: string; endTime: string; graceMinutes?: number },
  ) {
    await this.assertManagingProEnabled(agencyId);
    return this.shifts.create({
      agencyId,
      name: data.name,
      startTime: data.startTime,
      endTime: data.endTime,
      graceMinutes: data.graceMinutes ?? 15,
    });
  }

  async listShifts(agencyId: string) {
    await this.assertManagingProEnabled(agencyId);
    return this.shifts.listByAgency(agencyId);
  }

  async setShiftActive(agencyId: string, shiftId: string, isActive: boolean) {
    await this.assertManagingProEnabled(agencyId);
    const shift = await this.shifts.findById(shiftId);
    if (!shift) throw new NotFoundAppException('SHIFT_NOT_FOUND', 'Shift not found.');
    assertSameAgency(shift.agency, agencyId, 'SHIFT_NOT_IN_AGENCY');
    // Disabling never touches historical attendance — only blocks new
    // assignments (see assignShift) and stops appearing as an option.
    return this.shifts.setActive(shiftId, isActive);
  }

  async deleteShift(agencyId: string, shiftId: string) {
    await this.assertManagingProEnabled(agencyId);
    const shift = await this.shifts.findById(shiftId);
    if (!shift) throw new NotFoundAppException('SHIFT_NOT_FOUND', 'Shift not found.');
    assertSameAgency(shift.agency, agencyId, 'SHIFT_NOT_IN_AGENCY');
    await this.shifts.delete(shiftId);
  }

  async assignShift(agencyId: string, userId: string, shiftId: string | null) {
    await this.assertManagingProEnabled(agencyId);
    const agent = await this.usersService.findByIdScopedOrThrow(userId, agencyId);
    if (agent.role !== Role.DELIVERY_AGENT) {
      throw new ConflictAppException(
        'NOT_A_DELIVERY_AGENT',
        'Shifts can only be assigned to delivery agents.',
      );
    }
    if (shiftId) {
      const shift = await this.shifts.findById(shiftId);
      if (!shift) throw new NotFoundAppException('SHIFT_NOT_FOUND', 'Shift not found.');
      assertSameAgency(shift.agency, agencyId, 'SHIFT_NOT_IN_AGENCY');
      if (!shift.isActive) {
        throw new ConflictAppException(
          'SHIFT_INACTIVE',
          'This shift is disabled and cannot be newly assigned.',
        );
      }
    }
    return this.usersService.setShift(userId, shiftId);
  }
}
