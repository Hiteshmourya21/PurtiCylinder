import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { DEFAULT_THEME } from '../../common/theme/default-theme';
import { PlansService } from '../plans/plans.service';
import { Agency, AgencyDocument } from './schemas/agency.schema';
import { UpdateAgencyConfigDto } from './dto/update-agency-config.dto';
import { UpdateThemeDto } from './dto/update-theme.dto';

@Injectable()
export class AgenciesService {
  constructor(
    @InjectModel(Agency.name) private readonly agencyModel: Model<AgencyDocument>,
    private readonly plansService: PlansService,
  ) {}

  async createWithDefaultPlan(
    params: { name: string; ownerId: Types.ObjectId | string },
    session?: ClientSession,
  ) {
    const defaultPlan = await this.plansService.findDefault();
    const [agency] = await this.agencyModel.create(
      [{ name: params.name, owner: params.ownerId, plan: defaultPlan._id }],
      { session },
    );
    return agency;
  }

  async findByIdOrThrow(id: string) {
    const agency = await this.agencyModel.findById(id).lean();
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  async updateConfig(agencyId: string, dto: UpdateAgencyConfigDto) {
    const agency = await this.agencyModel.findById(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    Object.assign(agency.config, dto);
    await agency.save();
    return agency;
  }

  async assignPlan(agencyId: string, planId: string) {
    await this.plansService.findById(planId); // throws if not found
    const agency = await this.agencyModel.findByIdAndUpdate(agencyId, { plan: planId }, { new: true });
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  /** Effective plan limits/features + business config, for the "/agency/configuration" endpoint. */
  async getResolvedConfiguration(agencyId: string) {
    const agency = await this.agencyModel.findById(agencyId).populate('plan').lean();
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    const plan = agency.plan as unknown as {
      name: string;
      slug: string;
      limits: Record<string, number>;
      features: Record<string, boolean>;
    } | null;
    const resolved = this.plansService.resolveEffectiveConfig(plan, agency.planOverrides);
    return {
      agency: { id: agency._id, name: agency.name, subscriptionStatus: agency.subscriptionStatus },
      businessConfig: agency.config,
      plan: plan ? { name: plan.name, slug: plan.slug } : null,
      ...resolved,
    };
  }

  findAll() {
    return this.agencyModel.find().populate('plan', 'name slug').lean();
  }

  /** Resolves DEFAULT_THEME merged with this agency's stored overrides. Pass
   * null for platform_admin (no agency) or a pre-login context. */
  async getResolvedTheme(agencyId: string | null) {
    if (!agencyId) return DEFAULT_THEME;
    const agency = await this.agencyModel.findById(agencyId).lean();
    if (!agency) return DEFAULT_THEME;
    return {
      light: { ...DEFAULT_THEME.light, ...agency.theme?.light },
      dark: { ...DEFAULT_THEME.dark, ...agency.theme?.dark },
    };
  }

  async updateTheme(agencyId: string, dto: UpdateThemeDto) {
    const { features } = await this.getResolvedConfiguration(agencyId);
    if (!features.whiteLabel) {
      throw new ConflictAppException(
        'WHITE_LABEL_NOT_ON_PLAN',
        'Your current plan does not include custom branding. Upgrade to customize your theme.',
      );
    }
    const agency = await this.agencyModel.findById(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    agency.theme = {
      light: { ...agency.theme?.light, ...dto.light },
      dark: { ...agency.theme?.dark, ...dto.dark },
    };
    await agency.save();
    return this.getResolvedTheme(agencyId);
  }
}
