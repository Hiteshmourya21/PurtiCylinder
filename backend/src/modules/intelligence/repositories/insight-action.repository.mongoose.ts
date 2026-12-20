import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { InsightAction, InsightActionDocument, InsightStatus } from '../schemas/insight-action.schema';
import {
  InsightActionRecord,
  InsightActionRepository,
  ListInsightActionFilters,
  UpsertInsightActionData,
} from './insight-action.repository';

@Injectable()
export class MongooseInsightActionRepository implements InsightActionRepository {
  constructor(
    @InjectModel(InsightAction.name) private readonly model: Model<InsightActionDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async upsert(data: UpsertInsightActionData): Promise<InsightActionRecord> {
    const existing = await this.model.findOne({ agency: data.agencyId, dedupeKey: data.dedupeKey });
    if (existing) {
      existing.type = data.type;
      existing.severity = data.severity;
      existing.category = data.category;
      existing.message = data.message;
      existing.recommendedAction = data.recommendedAction ?? null;
      existing.relatedEntityType = data.relatedEntityType ?? null;
      existing.relatedEntityId = data.relatedEntityId ?? null;
      existing.generatedAt = data.generatedAt;
      await existing.save();
      return existing.toObject();
    }

    const _id = await this.idGenerator.generateId(ENTITY_CODES.INSIGHT_ACTION, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      type: data.type,
      severity: data.severity,
      category: data.category,
      message: data.message,
      recommendedAction: data.recommendedAction ?? null,
      relatedEntityType: data.relatedEntityType ?? null,
      relatedEntityId: data.relatedEntityId ?? null,
      dedupeKey: data.dedupeKey,
      generatedAt: data.generatedAt,
      status: 'open',
    });
    return created.toObject();
  }

  async deleteForEntity(agencyId: string, entityId: string): Promise<void> {
    await this.model.deleteMany({ agency: agencyId, relatedEntityId: entityId });
  }

  findById(id: string): Promise<InsightActionRecord | null> {
    return this.model.findById(id).lean();
  }

  async listForAgency(
    agencyId: string,
    filters: ListInsightActionFilters,
  ): Promise<{ data: InsightActionRecord[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const match: Record<string, unknown> = { agency: agencyId };
    if (filters.status) match.status = filters.status;
    if (filters.category) match.category = filters.category;

    const [data, total] = await Promise.all([
      this.model
        .find(match)
        .sort({ generatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.model.countDocuments(match),
    ]);
    return { data, total };
  }

  async updateStatus(
    id: string,
    status: InsightStatus,
    actionedBy: string | null,
  ): Promise<InsightActionRecord | null> {
    return this.model
      .findByIdAndUpdate(
        id,
        {
          status,
          actionedAt: status === 'open' ? null : new Date(),
          actionedBy: status === 'open' ? null : actionedBy,
        },
        { new: true },
      )
      .lean();
  }
}
