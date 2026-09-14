import { Plan } from '../schemas/plan.schema';
import { UpsertPlanDto } from '../dto/upsert-plan.dto';

export type PlanRecord = Plan & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface PlanRepository {
  findAll(opts?: { includeInactive?: boolean }): Promise<PlanRecord[]>;
  findById(id: string): Promise<PlanRecord | null>;
  findDefault(): Promise<PlanRecord | null>;
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: UpsertPlanDto): Promise<PlanRecord>;
  update(id: string, data: Partial<UpsertPlanDto>): Promise<PlanRecord | null>;
  setActive(id: string, isActive: boolean): Promise<PlanRecord | null>;
}

export const PLAN_REPOSITORY = Symbol('PLAN_REPOSITORY');
