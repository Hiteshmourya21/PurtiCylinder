import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { AgenciesService } from '../agencies/agencies.service';
import {
  ATTENDANCE_RECORD_REPOSITORY,
  AttendanceRecordFilters,
  AttendanceRecordRepository,
} from './repositories/attendance-record.repository';

export interface GeoPoint {
  lat: number;
  lng: number;
}

@Injectable()
export class AttendanceService {
  constructor(
    @Inject(ATTENDANCE_RECORD_REPOSITORY) private readonly records: AttendanceRecordRepository,
    private readonly agenciesService: AgenciesService,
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
    return this.records.clockIn({ agencyId, userId, clockInAt: new Date(), clockInLocation: location });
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
}
