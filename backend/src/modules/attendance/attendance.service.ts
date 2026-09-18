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
import { AttendanceStatus } from './schemas/attendance-record.schema';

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

@Injectable()
export class AttendanceService {
  constructor(
    @Inject(ATTENDANCE_RECORD_REPOSITORY) private readonly records: AttendanceRecordRepository,
    @Inject(SHIFT_REPOSITORY) private readonly shifts: ShiftRepository,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
  ) {}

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

  async clockIn(agencyId: string, userId: string, location: GeoPoint | null) {
    await this.assertManagingProEnabled(agencyId);
    const open = await this.records.findOpenForUser(agencyId, userId);
    if (open) throw new ConflictAppException('ALREADY_CLOCKED_IN', 'You are already clocked in.');

    const clockInAt = new Date();
    const user = await this.usersService.findByIdOrThrow(userId);
    let status: AttendanceStatus = 'present';
    if (user.shift) {
      const shift = await this.shifts.findById(user.shift);
      if (shift) status = computeClockInStatus(clockInAt, shift.startTime, shift.graceMinutes);
    }

    return this.records.clockIn({ agencyId, userId, clockInAt, clockInLocation: location, status });
  }

  async clockOut(agencyId: string, userId: string, location: GeoPoint | null) {
    await this.assertManagingProEnabled(agencyId);
    const open = await this.records.findOpenForUser(agencyId, userId);
    if (!open) throw new ConflictAppException('NOT_CLOCKED_IN', 'You are not currently clocked in.');
    const clockOutAt = new Date();
    const workingMinutes = Math.round((clockOutAt.getTime() - open.clockInAt.getTime()) / 60_000);
    return this.records.clockOut(open._id, { clockOutAt, clockOutLocation: location, workingMinutes });
  }

  async getStatus(agencyId: string, userId: string) {
    const open = await this.records.findOpenForUser(agencyId, userId);
    return { clockedIn: !!open, since: open?.clockInAt ?? null };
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
   * a day that already has a real punch or another status recorded.
   */
  async markLeave(agencyId: string, userId: string, date: Date) {
    await this.assertManagingProEnabled(agencyId);
    await this.usersService.findByIdScopedOrThrow(userId, agencyId);
    const dayStart = startOfDay(date);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const existing = await this.records.findForDay(agencyId, userId, dayStart, dayEnd);
    if (existing) {
      throw new ConflictAppException(
        'ATTENDANCE_ALREADY_RECORDED',
        'This day already has an attendance record.',
      );
    }
    return this.records.createStatusOnlyRecord({ agencyId, userId, date: dayStart, status: 'leave' });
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
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    let marked = 0;
    for (const agent of agents) {
      const existing = await this.records.findForDay(agencyId, agent._id, dayStart, dayEnd);
      if (existing) continue;
      await this.records.createStatusOnlyRecord({
        agencyId,
        userId: agent._id,
        date: dayStart,
        status: 'absent',
      });
      marked += 1;
    }
    return marked;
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
    }
    return this.usersService.setShift(userId, shiftId);
  }
}
