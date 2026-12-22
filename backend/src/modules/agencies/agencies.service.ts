import { Inject, Injectable } from '@nestjs/common';
import { TransactionContext } from '../../common/persistence/transaction.interface';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { DEFAULT_THEME } from '../../common/theme/default-theme';
import { PlansService } from '../plans/plans.service';
import { AddOnsService } from '../add-ons/add-ons.service';
import { UpdateAgencyConfigDto } from './dto/update-agency-config.dto';
import { UpdateThemeDto } from './dto/update-theme.dto';
import { AGENCY_REPOSITORY, AgencyRepository, AgencySearchFilters } from './repositories/agency.repository';

export type { AgencySearchFilters };

// How early a maintenance payment shows as due.
const MAINTENANCE_NOTICE_DAYS = 30;

function addYears(date: Date, years: number): Date {
  const next = new Date(date);
  next.setFullYear(next.getFullYear() + years);
  return next;
}

/**
 * How long a change made outside this backend (a script, a second server) can
 * go unnoticed. A change in the platform portal counts at once.
 */
const PLAN_CACHE_MS = 60_000;

interface PlanConfig {
  limits: Record<string, number>;
  features: Record<string, boolean>;
}

/** The platform portal stores -1 for "Unlimited"; a missing key means the plan never set it. */
export function isUnlimited(limit: number | null | undefined): limit is null | undefined {
  return limit == null || limit === -1;
}

@Injectable()
export class AgenciesService {
  /** What each agency's plan allows. Asked for several times in most requests and for every push. */
  private readonly planCache = new Map<
    string,
    { config: Promise<PlanConfig>; until: number; revision: string }
  >();

  constructor(
    @Inject(AGENCY_REPOSITORY) private readonly agencies: AgencyRepository,
    private readonly plansService: PlansService,
    private readonly addOnsService: AddOnsService,
  ) {}

  /** `_id` (the agency's own ID prefix) is allocated by the caller before this
   * runs — see AuthService.provisionAgency, which needs it up front to
   * compute the admin user's ID too. */
  async createWithDefaultPlan(
    params: { _id: string; name: string; ownerId: string },
    ctx?: TransactionContext,
  ) {
    const defaultPlan = await this.plansService.findDefault();
    return this.agencies.create(
      { _id: params._id, name: params.name, ownerId: params.ownerId, planId: defaultPlan._id },
      ctx,
    );
  }

  async findByIdOrThrow(id: string) {
    const agency = await this.agencies.findById(id);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  async updateConfig(agencyId: string, dto: UpdateAgencyConfigDto) {
    const agency = await this.agencies.mergeConfig(agencyId, dto);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  async assignPlan(agencyId: string, planId: string) {
    const plan = await this.plansService.findById(planId); // throws if not found
    const current = await this.findByIdOrThrow(agencyId);
    // The first year is included. A date that is already running is kept, so
    // assigning the plan again doesn't give away another free year.
    const dueAt = plan.maintenancePrice ? (current.maintenanceDueAt ?? addYears(new Date(), 1)) : null;
    const agency = await this.agencies.assignPlan(agencyId, planId, dueAt);
    this.planCache.delete(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  /** Overdue or due within the next `MAINTENANCE_NOTICE_DAYS`, for the platform overview. */
  async listMaintenanceDue() {
    const before = new Date(Date.now() + MAINTENANCE_NOTICE_DAYS * 86_400_000);
    const agencies = await this.agencies.listMaintenanceDue(before);
    return agencies.map((agency) => ({
      id: agency._id,
      name: agency.name,
      dueAt: agency.maintenanceDueAt,
      amount: agency.plan?.maintenancePrice ?? 0,
    }));
  }

  /**
   * One year on from the date that was due, not from today, so paying late
   * doesn't shift the yearly date. `dueAt` is the date the operator saw: a
   * second click on an old screen is refused instead of skipping a year.
   */
  async markMaintenancePaid(agencyId: string, dueAt: Date) {
    await this.findByIdOrThrow(agencyId);
    const agency = await this.agencies.moveMaintenanceDue(agencyId, dueAt, addYears(dueAt, 1));
    if (!agency) {
      throw new ConflictAppException(
        'MAINTENANCE_DATE_CHANGED',
        'This payment was already recorded. Refresh to see the new date.',
      );
    }
    return agency;
  }

  /** For an agency that joined before its plan had maintenance, or to correct a date. */
  async setMaintenanceDue(agencyId: string, dueAt: Date) {
    const current = await this.findByIdOrThrow(agencyId);
    const agency = await this.agencies.moveMaintenanceDue(agencyId, current.maintenanceDueAt ?? null, dueAt);
    if (!agency) {
      throw new ConflictAppException('MAINTENANCE_DATE_CHANGED', 'The date was just changed. Refresh and try again.');
    }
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
    activeAddOns:
      { addOn: { features?: string[]; feature?: string | null; isActive: boolean } | null }[] | undefined,
  ) {
    const resolved = this.plansService.resolveEffectiveConfig(plan, planOverrides);
    for (const entry of activeAddOns ?? []) {
      if (!entry.addOn?.isActive) continue;
      for (const featureKey of AgenciesService.addOnFeatureKeys(entry.addOn)) {
        resolved.features[featureKey] = true;
      }
    }
    return resolved;
  }

  /**
   * `features` (bundle) is the current shape; `feature` (singular) is kept
   * only so add-ons created before bundling existed still resolve — see the
   * schema's own comment. Every add-on created/edited from now on always
   * has `features` populated, so this fallback is dead weight the moment
   * every legacy row has been re-saved through the utility portal, but
   * costs nothing to keep until then.
   */
  private static addOnFeatureKeys(addOn: { features?: string[]; feature?: string | null }): string[] {
    if (addOn.features?.length) return addOn.features;
    return addOn.feature ? [addOn.feature] : [];
  }

  /** Effective plan limits/features + business config, for the "/agency/configuration" endpoint. */
  async getResolvedConfiguration(agencyId: string) {
    const agency = await this.agencies.findByIdWithPlanAndAddOns(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    const { plan, activeAddOns } = agency;
    const resolved = this.resolveFeaturesWithAddOns(plan, agency.planOverrides, activeAddOns);
    return {
      agency: { id: agency._id, name: agency.name, subscriptionStatus: agency.subscriptionStatus },
      businessConfig: agency.config,
      plan: plan
        ? {
            name: plan.name,
            slug: plan.slug,
            billingPeriod: plan.billingPeriod,
            price: plan.price,
            maintenancePrice: plan.maintenancePrice ?? 0,
          }
        : null,
      maintenanceDueAt: agency.maintenanceDueAt ?? null,
      activeAddOns: activeAddOns
        .filter((entry) => entry.addOn)
        .map((entry) => ({
          id: entry.addOn!._id,
          name: entry.addOn!.name,
          slug: entry.addOn!.slug,
          features: AgenciesService.addOnFeatureKeys(entry.addOn!),
          price: entry.addOn!.price,
          billingPeriod: entry.addOn!.billingPeriod,
          isActive: entry.addOn!.isActive,
          assignedAt: entry.assignedAt,
        })),
      ...resolved,
    };
  }

  private getPlanConfig(agencyId: string): Promise<PlanConfig> {
    const now = Date.now();
    const revision = `${this.plansService.revision}.${this.addOnsService.revision}`;
    const cached = this.planCache.get(agencyId);
    if (cached && cached.until > now && cached.revision === revision) return cached.config;

    // The promise itself is kept, so that requests at the same moment share one read.
    const config = this.getResolvedConfiguration(agencyId).then(({ limits, features }) => ({ limits, features }));
    const entry = { config, until: now + PLAN_CACHE_MS, revision };
    this.planCache.set(agencyId, entry);
    config.catch(() => {
      if (this.planCache.get(agencyId) === entry) this.planCache.delete(agencyId);
    });
    return config;
  }

  /** Lean read used by AuthService at login/refresh — never throws, missing == suspended. */
  async isSuspended(agencyId: string): Promise<boolean> {
    const status = await this.agencies.getSubscriptionStatus(agencyId);
    return status == null || status === 'suspended';
  }

  /**
   * Real (not just UI-hidden) plan/add-on gate for a backend action — see
   * featureGating.md for which features are enforced only in the frontend
   * vs. here too. Mirrors the existing WHITE_LABEL_NOT_ON_PLAN check in
   * updateTheme(); use the same pattern for any other feature that needs a
   * hard server-side block rather than just a hidden button.
   */
  async hasFeature(agencyId: string, featureKey: string): Promise<boolean> {
    const { features } = await this.getPlanConfig(agencyId);
    return features[featureKey] === true;
  }

  /**
   * For features an agency has unless its plan says no (`udharManagement`,
   * `pushNotifications`). A plan without the key leaves them on, as in the app.
   */
  async isSwitchedOff(agencyId: string, featureKey: string): Promise<boolean> {
    const { features } = await this.getPlanConfig(agencyId);
    return features[featureKey] === false;
  }

  /** Refuses new udhar. Paying back what is already owed always works. */
  async assertUdharAllowed(agencyId: string): Promise<void> {
    if (await this.isSwitchedOff(agencyId, 'udharManagement')) {
      throw new ConflictAppException(
        'UDHAR_NOT_ON_PLAN',
        "Udhar is not on your agency's plan. Choose cash, UPI or card.",
      );
    }
  }

  /**
   * Blocks a create once a Plan limit is used up. Existing records above a
   * lowered limit are never touched; only new ones are refused. The count is
   * not locked, so two simultaneous creates can pass the limit by one.
   */
  async assertWithinLimit(
    agencyId: string,
    limitKey: string,
    countUsed: () => Promise<number>,
    error: { code: string; message: (limit: number) => string },
  ): Promise<void> {
    const { limits } = await this.getPlanConfig(agencyId);
    const limit = limits[limitKey];
    if (isUnlimited(limit)) return;
    if ((await countUsed()) >= limit) throw new ConflictAppException(error.code, error.message(limit));
  }

  /** Every active agency id — for cron jobs sweeping all tenants (SLA/attendance/insight generation), not a paginated listing. */
  listActiveAgencyIds(): Promise<string[]> {
    return this.agencies.listActiveIds();
  }

  listDailySummaryDue(date: string) {
    return this.agencies.listDailySummaryDue(date);
  }

  countDailySummaries(date: string): Promise<number> {
    return this.agencies.countDailySummaries(date);
  }

  claimDailySummary(agencyId: string, date: string): Promise<boolean> {
    return this.agencies.claimDailySummary(agencyId, date);
  }

  async search(filters: AgencySearchFilters = {}) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const { data, total } = await this.agencies.search(filters);
    return { data, total, page, limit };
  }

  /** Full detail for the utility portal's agency detail page. */
  async getPlatformDetail(agencyId: string) {
    const agency = await this.agencies.findByIdWithFullRelations(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    const { plan } = agency;
    const resolved = this.resolveFeaturesWithAddOns(plan, agency.planOverrides, agency.activeAddOns);
    return {
      agency: {
        id: agency._id,
        name: agency.name,
        subscriptionStatus: agency.subscriptionStatus,
        isArchived: agency.isArchived,
        createdAt: agency.createdAt,
        maintenanceDueAt: agency.maintenanceDueAt ?? null,
      },
      owner: agency.owner,
      plan: plan
        ? { id: plan._id, name: plan.name, slug: plan.slug, maintenancePrice: plan.maintenancePrice ?? 0 }
        : null,
      businessConfig: agency.config,
      activeAddOns: agency.activeAddOns,
      ...resolved,
    };
  }

  async suspend(agencyId: string) {
    const agency = await this.agencies.suspend(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  /** Single "undo" action — clears both suspension and archival in one step. */
  async reactivate(agencyId: string) {
    const agency = await this.agencies.reactivate(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  /** Soft delete — never a real deleteOne. Archiving always implies suspended. */
  async archive(agencyId: string) {
    const agency = await this.agencies.archive(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  async assignAddOn(agencyId: string, addOnId: string) {
    await this.addOnsService.findById(addOnId); // throws if not found
    const agency = await this.findByIdOrThrow(agencyId);
    const alreadyAssigned = agency.activeAddOns.some((entry) => entry.addOn.toString() === addOnId);
    if (alreadyAssigned) {
      throw new ConflictAppException(
        'ADDON_ALREADY_ASSIGNED',
        'This add-on is already assigned to this agency.',
      );
    }
    const updated = await this.agencies.addActiveAddOn(agencyId, addOnId);
    this.planCache.delete(agencyId);
    return updated;
  }

  async removeAddOn(agencyId: string, addOnId: string) {
    const agency = await this.agencies.removeActiveAddOn(agencyId, addOnId);
    this.planCache.delete(agencyId);
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return agency;
  }

  /** Resolves DEFAULT_THEME merged with this agency's stored overrides. Pass
   * null for platform_admin (no agency) or a pre-login context. */
  async getResolvedTheme(agencyId: string | null) {
    if (!agencyId) return DEFAULT_THEME;
    const theme = await this.agencies.getTheme(agencyId);
    if (!theme) return DEFAULT_THEME;
    return {
      light: { ...DEFAULT_THEME.light, ...theme.light },
      dark: { ...DEFAULT_THEME.dark, ...theme.dark },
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
    const agency = await this.agencies.mergeTheme(agencyId, { light: dto.light, dark: dto.dark });
    if (!agency) throw new NotFoundAppException('AGENCY_NOT_FOUND', 'Agency not found.');
    return this.getResolvedTheme(agencyId);
  }
}
