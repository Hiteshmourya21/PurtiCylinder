import { Inject, Injectable } from '@nestjs/common';
import { NotFoundAppException } from '../../common/exceptions/app.exception';
import { Plan } from './schemas/plan.schema';
import { UpsertPlanDto } from './dto/upsert-plan.dto';
import { PLAN_REPOSITORY, PlanRepository } from './repositories/plan.repository';

// The "free" default plan every new agency starts on — deliberately modest
// so upgrading unlocks visible value once billing exists.
export const DEFAULT_PLAN_SEED: UpsertPlanDto = {
  name: 'Free',
  slug: 'free',
  limits: {
    maxWarehouses: 1,
    maxDeliveryAgents: 3,
    maxConsumers: 100,
    maxOrdersPerMonth: 500,
    // Warehouse-manager role (2026-09-21) — default 1 manager per warehouse,
    // utility-portal-editable per-agency for one that genuinely needs more.
    maxManagersPerWarehouse: 1,
  },
  features: {
    multiWarehouse: false,
    udharManagement: true,
    analyticsExport: false,
    whiteLabel: false,
    pushNotifications: false,
  },
  isDefault: true,
  billingPeriod: 'monthly',
  price: 0,
};

@Injectable()
export class PlansService {
  constructor(@Inject(PLAN_REPOSITORY) private readonly plans: PlanRepository) {}

  findAll(opts?: { includeInactive?: boolean }) {
    return this.plans.findAll(opts);
  }

  async findById(id: string) {
    const plan = await this.plans.findById(id);
    if (!plan) throw new NotFoundAppException('PLAN_NOT_FOUND', 'Plan not found.');
    return plan;
  }

  async findDefault() {
    const existing = await this.plans.findDefault();
    if (existing) return existing;
    return this.plans.create(DEFAULT_PLAN_SEED);
  }

  create(dto: UpsertPlanDto) {
    return this.plans.create(dto);
  }

  async update(id: string, dto: Partial<UpsertPlanDto>) {
    const plan = await this.plans.update(id, dto);
    if (!plan) throw new NotFoundAppException('PLAN_NOT_FOUND', 'Plan not found.');
    return plan;
  }

  /** Soft delete — deactivates the plan so it can no longer be newly assigned; agencies already on it are untouched. */
  async deactivate(id: string) {
    const plan = await this.plans.setActive(id, false);
    if (!plan) throw new NotFoundAppException('PLAN_NOT_FOUND', 'Plan not found.');
    return plan;
  }

  /** Merges a Plan's limits/features with an agency's overrides into an effective config. */
  resolveEffectiveConfig(
    plan: Pick<Plan, 'limits' | 'features'> | null,
    overrides: { limits?: Record<string, number>; features?: Record<string, boolean> } | undefined,
  ) {
    return {
      limits: { ...(plan?.limits ?? {}), ...(overrides?.limits ?? {}) },
      features: { ...(plan?.features ?? {}), ...(overrides?.features ?? {}) },
    };
  }
}
