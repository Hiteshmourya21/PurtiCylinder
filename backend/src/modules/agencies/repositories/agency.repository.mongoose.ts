import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { Agency, AgencyDocument } from '../schemas/agency.schema';
import { UpdateAgencyConfigDto } from '../dto/update-agency-config.dto';
import {
  AgencyRecord,
  AgencyRepository,
  AgencySearchFilters,
  AgencyWithRelations,
  DailySummaryAgency,
} from './agency.repository';

@Injectable()
export class MongooseAgencyRepository implements AgencyRepository {
  constructor(@InjectModel(Agency.name) private readonly agencyModel: Model<AgencyDocument>) {}

  async create(
    data: { _id: string; name: string; ownerId: string; planId: string },
    ctx?: TransactionContext,
  ): Promise<AgencyRecord> {
    const [agency] = await this.agencyModel.create(
      [{ _id: data._id, name: data.name, owner: data.ownerId, plan: data.planId }],
      { session: unwrapSession(ctx) },
    );
    return agency.toObject();
  }

  findById(id: string): Promise<AgencyRecord | null> {
    return this.agencyModel.findById(id).lean();
  }

  findByIdWithPlanAndAddOns(id: string): Promise<AgencyWithRelations | null> {
    return this.agencyModel
      .findById(id)
      .populate('plan')
      .populate('activeAddOns.addOn')
      .lean() as unknown as Promise<AgencyWithRelations | null>;
  }

  findByIdWithFullRelations(id: string): Promise<AgencyWithRelations | null> {
    return this.agencyModel
      .findById(id)
      .populate('plan')
      .populate('owner', 'name email')
      .populate('activeAddOns.addOn')
      .lean() as unknown as Promise<AgencyWithRelations | null>;
  }

  async getSubscriptionStatus(id: string): Promise<'active' | 'suspended' | null> {
    const agency = await this.agencyModel.findById(id).select('subscriptionStatus').lean();
    return agency?.subscriptionStatus ?? null;
  }

  async mergeConfig(id: string, patch: UpdateAgencyConfigDto): Promise<AgencyRecord | null> {
    const agency = await this.agencyModel.findById(id);
    if (!agency) return null;
    Object.assign(agency.config, patch);
    await agency.save();
    return agency.toObject();
  }

  assignPlan(id: string, planId: string, maintenanceDueAt: Date | null): Promise<AgencyRecord | null> {
    return this.agencyModel.findByIdAndUpdate(id, { plan: planId, maintenanceDueAt }, { new: true }).lean();
  }

  moveMaintenanceDue(id: string, expected: Date | null, next: Date): Promise<AgencyRecord | null> {
    return this.agencyModel
      .findOneAndUpdate({ _id: id, maintenanceDueAt: expected }, { maintenanceDueAt: next }, { new: true })
      .lean();
  }

  listMaintenanceDue(before: Date): Promise<AgencyWithRelations[]> {
    return this.agencyModel
      .find({ isArchived: { $ne: true }, maintenanceDueAt: { $ne: null, $lte: before } })
      .sort({ maintenanceDueAt: 1 })
      .populate('plan', 'name slug maintenancePrice')
      .lean() as unknown as Promise<AgencyWithRelations[]>;
  }

  async search(filters: AgencySearchFilters): Promise<{ data: AgencyWithRelations[]; total: number }> {
    const filter: Record<string, unknown> = {};
    if (!filters.includeArchived) filter.isArchived = { $ne: true };
    if (filters.status) filter.subscriptionStatus = filters.status;
    if (filters.search) filter.name = new RegExp(filters.search.trim(), 'i');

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
        .lean() as unknown as Promise<AgencyWithRelations[]>,
      this.agencyModel.countDocuments(filter),
    ]);
    return { data, total };
  }

  async listActiveIds(): Promise<string[]> {
    const rows = await this.agencyModel
      .find({ isArchived: { $ne: true }, subscriptionStatus: 'active' })
      .select('_id')
      .lean();
    return rows.map((r) => r._id);
  }

  async listDailySummaryDue(date: string): Promise<DailySummaryAgency[]> {
    const rows = await this.agencyModel
      .find({
        isArchived: { $ne: true },
        subscriptionStatus: 'active',
        'config.dailySummaryEmail': { $in: ['en', 'hi'] },
        dailySummaryFor: { $ne: date },
      })
      .select('name owner config.dailySummaryEmail')
      .sort({ _id: 1 })
      .lean();
    return rows.map((row) => ({
      id: row._id,
      name: row.name,
      ownerId: row.owner,
      language: row.config.dailySummaryEmail as 'en' | 'hi',
    }));
  }

  countDailySummaries(date: string): Promise<number> {
    return this.agencyModel.countDocuments({ dailySummaryFor: date });
  }

  async claimDailySummary(id: string, date: string): Promise<boolean> {
    const result = await this.agencyModel.updateOne(
      { _id: id, dailySummaryFor: { $ne: date } },
      { dailySummaryFor: date },
    );
    return result.modifiedCount === 1;
  }

  suspend(id: string): Promise<AgencyRecord | null> {
    return this.agencyModel.findByIdAndUpdate(id, { subscriptionStatus: 'suspended' }, { new: true }).lean();
  }

  reactivate(id: string): Promise<AgencyRecord | null> {
    return this.agencyModel
      .findByIdAndUpdate(id, { subscriptionStatus: 'active', isArchived: false }, { new: true })
      .lean();
  }

  archive(id: string): Promise<AgencyRecord | null> {
    return this.agencyModel
      .findByIdAndUpdate(id, { isArchived: true, subscriptionStatus: 'suspended' }, { new: true })
      .lean();
  }

  async addActiveAddOn(id: string, addOnId: string): Promise<AgencyRecord | null> {
    const agency = await this.agencyModel.findById(id);
    if (!agency) return null;
    agency.activeAddOns.push({ addOn: addOnId, assignedAt: new Date() });
    await agency.save();
    return agency.toObject();
  }

  removeActiveAddOn(id: string, addOnId: string): Promise<AgencyRecord | null> {
    return this.agencyModel
      .findByIdAndUpdate(id, { $pull: { activeAddOns: { addOn: addOnId } } }, { new: true })
      .lean();
  }

  async getTheme(
    id: string,
  ): Promise<{ light?: Record<string, string>; dark?: Record<string, string> } | null> {
    const agency = await this.agencyModel.findById(id).select('theme').lean();
    return agency?.theme ?? null;
  }

  async mergeTheme(
    id: string,
    patch: { light?: Record<string, string>; dark?: Record<string, string> },
  ): Promise<AgencyRecord | null> {
    const agency = await this.agencyModel.findById(id);
    if (!agency) return null;
    agency.theme = {
      light: { ...agency.theme?.light, ...patch.light },
      dark: { ...agency.theme?.dark, ...patch.dark },
    };
    await agency.save();
    return agency.toObject();
  }
}
