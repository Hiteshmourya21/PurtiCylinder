import { PerformanceTarget } from '../schemas/performance-target.schema';

export type PerformanceTargetRecord = PerformanceTarget & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface CreatePerformanceTargetData {
  agencyId: string;
  userId: string;
  metricKey: string;
  period: 'daily' | 'weekly' | 'monthly';
  targetValue: number;
  periodStart: Date;
  periodEnd: Date;
}

export interface PerformanceTargetRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreatePerformanceTargetData): Promise<PerformanceTargetRecord>;
  findById(id: string): Promise<PerformanceTargetRecord | null>;
  /** Every target for one user, most recent period first — admin's per-agent view and the agent's own "my targets" view both use this. */
  listForUser(agencyId: string, userId: string): Promise<PerformanceTargetRecord[]>;
  delete(id: string): Promise<void>;
}

export const PERFORMANCE_TARGET_REPOSITORY = Symbol('PERFORMANCE_TARGET_REPOSITORY');
