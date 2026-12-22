import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { Agency } from '../schemas/agency.schema';
import { UpdateAgencyConfigDto } from '../dto/update-agency-config.dto';

export type AgencyRecord = Agency & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface AgencySearchFilters {
  search?: string;
  status?: 'active' | 'suspended';
  page?: number;
  limit?: number;
  includeArchived?: boolean;
}

// Loosely typed populated-relation shapes — mirrors what the current code
// already does with inline `as unknown as {...}` casts after `.populate()`,
// since Mongoose's static types don't reflect populate() results anyway.
export interface ResolvedPlanRef {
  _id: string;
  name: string;
  slug: string;
  limits: Record<string, number>;
  features: Record<string, boolean>;
  billingPeriod: string;
  price: number;
  maintenancePrice?: number;
}
export interface ResolvedAddOnRef {
  addOn: {
    _id: string;
    name: string;
    slug: string;
    features?: string[];
    // Deprecated — see AddOn schema's own comment. Only populated on
    // add-ons created before bundling existed.
    feature?: string | null;
    price: number;
    billingPeriod: string;
    isActive: boolean;
  } | null;
  assignedAt: Date;
}
export interface AgencyWithRelations extends Omit<AgencyRecord, 'plan' | 'activeAddOns' | 'owner'> {
  plan: ResolvedPlanRef | null;
  activeAddOns: ResolvedAddOnRef[];
  owner: { _id: string; name: string; email: string } | string;
}

export interface DailySummaryAgency {
  id: string;
  name: string;
  ownerId: string;
  language: 'en' | 'hi';
}

export interface AgencyRepository {
  /** Generates no id itself — `_id` (the agency's own ID prefix) is allocated
   * by the caller (AuthService) before this runs. */
  create(
    data: { _id: string; name: string; ownerId: string; planId: string },
    ctx?: TransactionContext,
  ): Promise<AgencyRecord>;
  findById(id: string): Promise<AgencyRecord | null>;
  /** `plan` + `activeAddOns.addOn` populated — for /agency/configuration. */
  findByIdWithPlanAndAddOns(id: string): Promise<AgencyWithRelations | null>;
  /** `plan` + `owner` + `activeAddOns.addOn` populated — for the utility portal's agency detail page. */
  findByIdWithFullRelations(id: string): Promise<AgencyWithRelations | null>;
  getSubscriptionStatus(id: string): Promise<'active' | 'suspended' | null>;
  /** Merges the partial into the existing config subdocument (not a full replace). */
  mergeConfig(id: string, patch: UpdateAgencyConfigDto): Promise<AgencyRecord | null>;
  assignPlan(id: string, planId: string, maintenanceDueAt: Date | null): Promise<AgencyRecord | null>;
  /** Sets the next due date, only if it is still `expected`. Null = not found or already changed. */
  moveMaintenanceDue(id: string, expected: Date | null, next: Date): Promise<AgencyRecord | null>;
  /** Not archived and due on or before `before`, earliest first, with `plan` populated. */
  listMaintenanceDue(before: Date): Promise<AgencyWithRelations[]>;
  search(filters: AgencySearchFilters): Promise<{ data: AgencyWithRelations[]; total: number }>;
  /** Every non-archived, non-suspended agency id — for cron jobs that need to sweep all tenants (SLA delay checks, absent-marking, proactive insight generation), not the paginated utility-portal listing. */
  listActiveIds(): Promise<string[]>;
  /** Active agencies that want the daily summary email and have none for `date` yet. */
  listDailySummaryDue(date: string): Promise<DailySummaryAgency[]>;
  countDailySummaries(date: string): Promise<number>;
  /** False when another run already took this agency and day. */
  claimDailySummary(id: string, date: string): Promise<boolean>;
  suspend(id: string): Promise<AgencyRecord | null>;
  reactivate(id: string): Promise<AgencyRecord | null>;
  archive(id: string): Promise<AgencyRecord | null>;
  addActiveAddOn(id: string, addOnId: string): Promise<AgencyRecord | null>;
  removeActiveAddOn(id: string, addOnId: string): Promise<AgencyRecord | null>;
  getTheme(id: string): Promise<{ light?: Record<string, string>; dark?: Record<string, string> } | null>;
  /** Merges the partial into the existing theme (not a full replace). */
  mergeTheme(
    id: string,
    patch: { light?: Record<string, string>; dark?: Record<string, string> },
  ): Promise<AgencyRecord | null>;
}

export const AGENCY_REPOSITORY = Symbol('AGENCY_REPOSITORY');
