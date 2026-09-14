import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { NotFoundAppException } from '../../common/exceptions/app.exception';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../common/identifiers/id-format.util';
import { Plan, PlanDocument } from './schemas/plan.schema';
import { UpsertPlanDto } from './dto/upsert-plan.dto';

// The "free" default plan every new agency starts on — deliberately modest
// so upgrading unlocks visible value once billing exists.
export const DEFAULT_PLAN_SEED: UpsertPlanDto = {
  name: 'Free',
  slug: 'free',
  limits: { maxWarehouses: 1, maxDeliveryAgents: 3, maxConsumers: 100, maxOrdersPerMonth: 500 },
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
  constructor(
    @InjectModel(Plan.name) private readonly planModel: Model<PlanDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  findAll(opts?: { includeInactive?: boolean }) {
    const filter = opts?.includeInactive ? {} : { isActive: true };
    return this.planModel.find(filter).lean();
  }

  async findById(id: string) {
    const plan = await this.planModel.findById(id).lean();
    if (!plan) throw new NotFoundAppException('PLAN_NOT_FOUND', 'Plan not found.');
    return plan;
  }

  async findDefault() {
    const existing = await this.planModel.findOne({ isDefault: true }).lean();
    if (existing) return existing;
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.PLAN);
    const created = await this.planModel.create({ _id, ...DEFAULT_PLAN_SEED });
    return created.toObject();
  }

  async create(dto: UpsertPlanDto) {
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.PLAN);
    return this.planModel.create({ _id, ...dto });
  }

  async update(id: string, dto: Partial<UpsertPlanDto>) {
    const plan = await this.planModel.findByIdAndUpdate(id, dto, { new: true });
    if (!plan) throw new NotFoundAppException('PLAN_NOT_FOUND', 'Plan not found.');
    return plan;
  }

  /** Soft delete — deactivates the plan so it can no longer be newly assigned; agencies already on it are untouched. */
  async deactivate(id: string) {
    const plan = await this.planModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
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
