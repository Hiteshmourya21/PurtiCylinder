import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { AgenciesService } from '../agencies/agencies.service';
import {
  INSIGHT_ACTION_REPOSITORY,
  InsightActionRepository,
  ListInsightActionFilters,
} from './repositories/insight-action.repository';
import { InsightStatus } from './schemas/insight-action.schema';
import { GeneratedInsight } from './lib/insight-rules';

export interface InsightToPersist extends GeneratedInsight {
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
}

// Owns the InsightAction collection — the shared, dismissible-recommendation
// model backing the Action Center (see premiumModules.md §4). Intelligence
// Pro is the only writer for now; Delivery Pro/Managing Pro can inject this
// service later to surface their own alerts through the same queue.
@Injectable()
export class IntelligenceActionsService {
  constructor(
    @Inject(INSIGHT_ACTION_REPOSITORY) private readonly insightActions: InsightActionRepository,
    private readonly agenciesService: AgenciesService,
  ) {}

  async assertIntelligenceProEnabled(agencyId: string): Promise<void> {
    const enabled = await this.agenciesService.hasFeature(agencyId, 'intelligencePro');
    if (!enabled) {
      throw new ConflictAppException(
        'INTELLIGENCE_PRO_NOT_ON_PLAN',
        'Intelligence Pro is not enabled for your agency. Ask your admin to add the Intelligence Pro add-on.',
      );
    }
  }

  /**
   * Only warning/critical insights get persisted to the Action Center —
   * routine "up 12%" good-news (info) insights stay report-only so the
   * queue doesn't fill with things that don't need action. `periodKey`
   * (e.g. the report's `from` date) plus the insight type/entity forms the
   * dedupe key, so regenerating the same report doesn't spam duplicate rows.
   */
  async persist(agencyId: string, periodKey: string, insights: InsightToPersist[]): Promise<void> {
    const actionable = insights.filter((i) => i.severity === 'warning' || i.severity === 'critical');
    const generatedAt = new Date();
    await Promise.all(
      actionable.map((insight) =>
        this.insightActions.upsert({
          agencyId,
          type: insight.type,
          severity: insight.severity,
          message: insight.message,
          recommendedAction: insight.recommendedAction ?? null,
          relatedEntityType: insight.relatedEntityType ?? null,
          relatedEntityId: insight.relatedEntityId ?? null,
          dedupeKey: `${insight.type}:${insight.relatedEntityId ?? 'agency'}:${periodKey}`,
          generatedAt,
        }),
      ),
    );
  }

  async listForAgency(agencyId: string, filters: ListInsightActionFilters) {
    await this.assertIntelligenceProEnabled(agencyId);
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const { data, total } = await this.insightActions.listForAgency(agencyId, { ...filters, page, limit });
    return { data, total, page, limit };
  }

  async updateStatus(agencyId: string, id: string, status: InsightStatus, actionedBy: string) {
    await this.assertIntelligenceProEnabled(agencyId);
    const existing = await this.insightActions.findById(id);
    if (!existing) throw new NotFoundAppException('INSIGHT_ACTION_NOT_FOUND', 'Insight not found.');
    assertSameAgency(existing.agency, agencyId, 'INSIGHT_ACTION_NOT_IN_AGENCY');
    return this.insightActions.updateStatus(id, status, status === 'open' ? null : actionedBy);
  }
}
