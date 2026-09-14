import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { DEFAULT_THEME } from '../../common/theme/default-theme';
import { PlansService } from '../plans/plans.service';
import { AddOnsService } from '../add-ons/add-ons.service';
import { Agency, AgencyDocument } from './schemas/agency.schema';
import { UpdateAgencyConfigDto } from './dto/update-agency-config.dto';
import { UpdateThemeDto } from './dto/update-theme.dto';

export interface AgencySearchFilters {
  search?: string;
  status?: 'active' | 'suspended';
  page?: number;
  limit?: number;
  includeArchived?: boolean;
}

@Injectable()
export class AgenciesService {
  constructor(
    @InjectModel(Agency.name) private readonly agencyModel: Model<AgencyDocument>,
    private readonly plansService: PlansService,
    private readonly addOnsService: AddOnsService,
  ) {}

  /** `_id` (the agency's own ID prefix) is allocated by the caller before this
   * runs — see AuthService.provisionAgency, which needs it up front to
   * compute the admin user's ID too. */
  async createWithDefaultPlan(
    params: { _id: string; name: string; ownerId: string },
    session?: ClientSession,
  ) {
    const defaultPlan = await this.plansService.findDefault();
    const [agency] = await this.agencyModel.create(
      [{ _id: params._id, name: params.name, owner: params.ownerId, plan: defaultPlan._id }],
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

  /**
   * Merges a Plan's effective config with whatever add-ons this agency
   * currently has active — an add-on only grants its feature while BOTH the
   * assignment record exists AND the add-on itself is still active
   * (deactivating an add-on immediately stops it granting anything, without
   * touching any agency's assignment record).
   */
  private resolveFeaturesWithAddOns(
    plan: { limits: Record<string, number>; features: Record<string, boolean> } | null,
    planOverrides: { limits?: Record<string, number>; features?: Record<string, boolean> } | undefined,
    activeAddOns: { addOn: { feature: string; isActive: boolean } | null }[] | undefined,
  ) {
    const resolved = this.plansService.resolveEffectiveConfig(plan, planOverrides);
    for (const entry of activeAddOns ?? []) {
      if (entry.addOn?.isActive) resolved.features[entry.addOn.feature] = true;
    }
    return resolved;
  }

  /** Effective plan limits/features + business config, for the "/agency/configuration" endpoint. */
  async getResolvedConfiguration(agencyId: string) {
    const agency = await this.agencyModel
      .findById(agencyId)
      .populate('plan')
      .populate('activeAddOns.addOn')
      .lean();
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    const plan = agency.plan as unknown as {
      name: string;
      slug: string;
      limits: Record<string, number>;
      features: Record<string, boolean>;
      billingPeriod: string;
      price: number;
    } | null;
    const activeAddOns = agency.activeAddOns as unknown as {
      addOn: { _id: unknown; name: string; slug: string; feature: string; price: number; billingPeriod: string; isActive: boolean } | null;
      assignedAt: Date;
    }[];
    const resolved = this.resolveFeaturesWithAddOns(plan, agency.planOverrides, activeAddOns);
    return {
      agency: { id: agency._id, name: agency.name, subscriptionStatus: agency.subscriptionStatus },
      businessConfig: agency.config,
      plan: plan
        ? { name: plan.name, slug: plan.slug, billingPeriod: plan.billingPeriod, price: plan.price }
        : null,
      activeAddOns: activeAddOns
        .filter((entry) => entry.addOn)
        .map((entry) => ({
          id: entry.addOn!._id,
          name: entry.addOn!.name,
          slug: entry.addOn!.slug,
          feature: entry.addOn!.feature,
          price: entry.addOn!.price,
          billingPeriod: entry.addOn!.billingPeriod,
          isActive: entry.addOn!.isActive,
          assignedAt: entry.assignedAt,
        })),
      ...resolved,
    };
  }

  /** Lean read used by AuthService at login/refresh — never throws, missing == suspended. */
  async isSuspended(agencyId: string): Promise<boolean> {
    const agency = await this.agencyModel.findById(agencyId).select('subscriptionStatus').lean();
    return !agency || agency.subscriptionStatus === 'suspended';
  }

  /**
   * Real (not just UI-hidden) plan/add-on gate for a backend action — see
   * featureGating.md for which features are enforced only in the frontend
   * vs. here too. Mirrors the existing WHITE_LABEL_NOT_ON_PLAN check in
   * updateTheme(); use the same pattern for any other feature that needs a
   * hard server-side block rather than just a hidden button.
   */
  async hasFeature(agencyId: string, featureKey: string): Promise<boolean> {
    const { features } = await this.getResolvedConfiguration(agencyId);
    return features[featureKey] === true;
  }

  async search(filters: AgencySearchFilters = {}) {
    const filter: Record<string, unknown> = {};
    if (!filters.includeArchived) filter.isArchived = { $ne: true };
    if (filters.status) filter.subscriptionStatus = filters.status;
    if (filters.search) {
      filter.name = new RegExp(filters.search.trim(), 'i');
    }

    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const [data, total] = await Promise.all([
      this.agencyModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('plan', 'name slug')
        .populate('owner', 'name email')
        .lean(),
      this.agencyModel.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  /** Full detail for the utility portal's agency detail page. */
  async getPlatformDetail(agencyId: string) {
    const agency = await this.agencyModel
      .findById(agencyId)
      .populate('plan')
      .populate('owner', 'name email')
      .populate('activeAddOns.addOn')
      .lean();
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    const plan = agency.plan as unknown as {
      _id: string;
      name: string;
      slug: string;
      limits: Record<string, number>;
      features: Record<string, boolean>;
    } | null;
    const resolved = this.resolveFeaturesWithAddOns(
      plan,
      agency.planOverrides,
      agency.activeAddOns as unknown as { addOn: { feature: string; isActive: boolean } | null }[],
    );
    return {
      agency: {
        id: agency._id,
        name: agency.name,
        subscriptionStatus: agency.subscriptionStatus,
        isArchived: agency.isArchived,
        createdAt: (agency as any).createdAt,
      },
      owner: agency.owner,
      plan: plan ? { id: plan._id, name: plan.name, slug: plan.slug } : null,
      businessConfig: agency.config,
      activeAddOns: agency.activeAddOns,
      ...resolved,
    };
  }

  async suspend(agencyId: string) {
    const agency = await this.agencyModel.findByIdAndUpdate(
      agencyId,
      { subscriptionStatus: 'suspended' },
      { new: true },
    );
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  /** Single "undo" action — clears both suspension and archival in one step. */
  async reactivate(agencyId: string) {
    const agency = await this.agencyModel.findByIdAndUpdate(
      agencyId,
      { subscriptionStatus: 'active', isArchived: false },
      { new: true },
    );
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  /** Soft delete — never a real deleteOne. Archiving always implies suspended. */
  async archive(agencyId: string) {
    const agency = await this.agencyModel.findByIdAndUpdate(
      agencyId,
      { isArchived: true, subscriptionStatus: 'suspended' },
      { new: true },
    );
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  async assignAddOn(agencyId: string, addOnId: string) {
    await this.addOnsService.findById(addOnId); // throws if not found
    const agency = await this.agencyModel.findById(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    const alreadyAssigned = agency.activeAddOns.some((entry) => entry.addOn.toString() === addOnId);
    if (alreadyAssigned) {
      throw new ConflictAppException('ADDON_ALREADY_ASSIGNED', 'This add-on is already assigned to this agency.');
    }
    agency.activeAddOns.push({ addOn: addOnId, assignedAt: new Date() });
    await agency.save();
    return agency;
  }

  async removeAddOn(agencyId: string, addOnId: string) {
    const agency = await this.agencyModel.findByIdAndUpdate(
      agencyId,
      { $pull: { activeAddOns: { addOn: addOnId } } },
      { new: true },
    );
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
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
