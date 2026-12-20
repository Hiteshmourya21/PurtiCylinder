import {
  InsightAction,
  InsightCategory,
  InsightSeverity,
  InsightStatus,
} from '../schemas/insight-action.schema';

export type InsightActionRecord = InsightAction & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface UpsertInsightActionData {
  agencyId: string;
  type: string;
  severity: InsightSeverity;
  category: InsightCategory;
  message: string;
  recommendedAction?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  dedupeKey: string;
  generatedAt: Date;
}

export interface ListInsightActionFilters {
  status?: InsightStatus;
  category?: InsightCategory;
  page?: number;
  limit?: number;
}

export interface InsightActionRepository {
  /**
   * Insert-or-refresh by `dedupeKey` — re-running insight generation for the
   * same period/entity updates the message/severity of the existing open
   * row instead of spamming a new one. A row the admin already
   * dismissed/actioned is left alone (its status is not reset).
   */
  upsert(data: UpsertInsightActionData): Promise<InsightActionRecord>;
  findById(id: string): Promise<InsightActionRecord | null>;
  /** Insights about one customer or agent: their text names the person. */
  deleteForEntity(agencyId: string, entityId: string): Promise<void>;
  listForAgency(
    agencyId: string,
    filters: ListInsightActionFilters,
  ): Promise<{ data: InsightActionRecord[]; total: number }>;
  updateStatus(
    id: string,
    status: InsightStatus,
    actionedBy: string | null,
  ): Promise<InsightActionRecord | null>;
}

export const INSIGHT_ACTION_REPOSITORY = Symbol('INSIGHT_ACTION_REPOSITORY');
