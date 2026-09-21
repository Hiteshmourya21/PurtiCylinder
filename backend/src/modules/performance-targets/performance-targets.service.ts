import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { AgenciesService } from '../agencies/agencies.service';
import { OrdersService } from '../orders/orders.service';
import { AttendanceService } from '../attendance/attendance.service';
import { CreatePerformanceTargetDto } from './dto/create-performance-target.dto';
import {
  PERFORMANCE_TARGET_REPOSITORY,
  PerformanceTargetRecord,
  PerformanceTargetRepository,
} from './repositories/performance-target.repository';

@Injectable()
export class PerformanceTargetsService {
  constructor(
    @Inject(PERFORMANCE_TARGET_REPOSITORY) private readonly targets: PerformanceTargetRepository,
    private readonly agenciesService: AgenciesService,
    private readonly ordersService: OrdersService,
    private readonly attendanceService: AttendanceService,
  ) {}

  private async assertManagingProEnabled(agencyId: string): Promise<void> {
    const hasManagingPro = await this.agenciesService.hasFeature(agencyId, 'managingPro');
    if (!hasManagingPro) {
      throw new ConflictAppException(
        'MANAGING_PRO_NOT_ON_PLAN',
        'Managing Pro is not enabled for your agency. Ask your admin to add the Managing Pro add-on.',
      );
    }
  }

  async create(agencyId: string, dto: CreatePerformanceTargetDto) {
    await this.assertManagingProEnabled(agencyId);
    const { periodStart, periodEnd } = currentPeriodRange(dto.period);
    return this.targets.create({
      agencyId,
      userId: dto.userId,
      metricKey: dto.metricKey,
      period: dto.period,
      targetValue: dto.targetValue,
      periodStart,
      periodEnd,
    });
  }

  /** Every target for one user, each with its computed current achievement. */
  async listForUser(agencyId: string, userId: string) {
    await this.assertManagingProEnabled(agencyId);
    const targets = await this.targets.listForUser(agencyId, userId);
    return Promise.all(targets.map((target) => this.withAchievement(agencyId, target)));
  }

  async delete(agencyId: string, id: string) {
    await this.assertManagingProEnabled(agencyId);
    const target = await this.targets.findById(id);
    if (!target) throw new NotFoundAppException('TARGET_NOT_FOUND', 'Target not found.');
    assertSameAgency(target.agency, agencyId, 'TARGET_NOT_IN_AGENCY');
    await this.targets.delete(id);
  }

  private async withAchievement(agencyId: string, target: PerformanceTargetRecord) {
    const actual = await this.computeActualValue(agencyId, target);
    return {
      ...target,
      actualValue: actual,
      achievementPercent: target.targetValue > 0 ? Math.round((actual / target.targetValue) * 100) : 0,
    };
  }

  // The one place a new metric key needs a new case — everything else
  // (schema, DTO's IsIn list aside, CRUD, the frontend) is metric-agnostic.
  private async computeActualValue(agencyId: string, target: PerformanceTargetRecord): Promise<number> {
    switch (target.metricKey) {
      case 'deliveriesCompleted':
        return this.ordersService.countDeliveredForAgent(
          agencyId,
          target.user,
          target.periodStart,
          target.periodEnd,
        );
      case 'collectionAmount':
        return this.ordersService.sumCollectedForAgent(
          agencyId,
          target.user,
          target.periodStart,
          target.periodEnd,
        );
      case 'cylindersDelivered':
        return this.ordersService.sumCylindersDeliveredForAgent(
          agencyId,
          target.user,
          target.periodStart,
          target.periodEnd,
        );
      case 'attendanceRate': {
        const { data } = await this.attendanceService.listForAgency(agencyId, {
          userId: target.user,
          from: target.periodStart,
          to: target.periodEnd,
          limit: 200,
        });
        const presentDays = data.filter((r) => r.status === 'present' || r.status === 'late').length;
        const periodDays = Math.max(
          1,
          Math.round((target.periodEnd.getTime() - target.periodStart.getTime()) / (24 * 60 * 60 * 1000)),
        );
        return Math.round((presentDays / periodDays) * 100);
      }
      default:
        return Promise.resolve(0);
    }
  }
}

// Weeks start Monday (India-standard business week). All boundaries are
// local-server-time midnight — fine for a small-agency-scale feature where
// "which day did I hit 25 deliveries" doesn't need timezone precision.
export function currentPeriodRange(
  period: 'daily' | 'weekly' | 'monthly',
  now = new Date(),
): { periodStart: Date; periodEnd: Date } {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === 'daily') {
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { periodStart: start, periodEnd: end };
  }

  if (period === 'weekly') {
    const dayOfWeek = start.getDay(); // 0 = Sunday
    const diffToMonday = (dayOfWeek + 6) % 7;
    start.setDate(start.getDate() - diffToMonday);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { periodStart: start, periodEnd: end };
  }

  // monthly
  start.setDate(1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { periodStart: start, periodEnd: end };
}
