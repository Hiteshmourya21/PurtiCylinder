import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AgenciesService } from '../agencies/agencies.service';
import { IntelligenceReportService } from './intelligence-report.service';

// Proactive insight generation — until now, every insight only came into
// existence when an admin actually opened a report or the Action Center
// (no scheduler existed anywhere in the codebase, see premiumModules.md
// infra gap #1). This closes that gap the same way Delivery Pro's SLA
// sweep and Managing Pro's absent-marking do: one daily run per agency,
// reusing generateBusinessReport's own insight-persistence side effect
// rather than duplicating the detection logic.
@Injectable()
export class IntelligenceScheduler {
  private readonly logger = new Logger(IntelligenceScheduler.name);

  constructor(
    private readonly agenciesService: AgenciesService,
    private readonly reports: IntelligenceReportService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async generateDailyInsights(): Promise<void> {
    const agencyIds = await this.agenciesService.listActiveAgencyIds();
    for (const agencyId of agencyIds) {
      try {
        const enabled = await this.agenciesService.hasFeature(agencyId, 'intelligencePro');
        if (!enabled) continue;
        // Default trailing-30-day window, compared against the previous
        // 30 days — the same default a human opening the dashboard gets.
        await this.reports.generateBusinessReport(agencyId, { compare: true });
      } catch (err) {
        // One agency's failure must never abort the sweep for the rest.
        this.logger.error(
          `Daily insight generation failed for agency ${agencyId}`,
          err instanceof Error ? err.stack : err,
        );
      }
    }
  }
}
