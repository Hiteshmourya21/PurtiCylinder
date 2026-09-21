import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AgenciesService } from '../agencies/agencies.service';
import { AttendanceService } from './attendance.service';

// Daily auto-absent marking (premiumModules.md infra gap #1's own example
// of why Managing Pro needed a scheduler). Runs once, early morning,
// classifying *yesterday* — never today, so a day in progress is never
// prematurely marked absent.
@Injectable()
export class AttendanceScheduler {
  private readonly logger = new Logger(AttendanceScheduler.name);

  constructor(
    private readonly agenciesService: AgenciesService,
    private readonly attendanceService: AttendanceService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async markYesterdaysAbsentees(): Promise<void> {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const agencyIds = await this.agenciesService.listActiveAgencyIds();
    for (const agencyId of agencyIds) {
      try {
        const enabled = await this.agenciesService.hasFeature(agencyId, 'managingPro');
        if (!enabled) continue;
        const marked = await this.attendanceService.markAbsentees(agencyId, yesterday);
        if (marked > 0) this.logger.log(`Marked ${marked} agent(s) absent for agency ${agencyId}.`);
      } catch (err) {
        // One agency's failure must never abort the sweep for the rest.
        this.logger.error(
          `Absent-marking failed for agency ${agencyId}`,
          err instanceof Error ? err.stack : err,
        );
      }
    }
  }
}
