import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { PendingManagerAction, PendingManagerActionDocument } from '../schemas/pending-manager-action.schema';
import {
  CreatePendingManagerActionData,
  ListPendingManagerActionFilters,
  PendingManagerActionRecord,
  PendingManagerActionRepository,
} from './pending-manager-action.repository';

@Injectable()
export class MongoosePendingManagerActionRepository implements PendingManagerActionRepository {
  constructor(
    @InjectModel(PendingManagerAction.name) private readonly model: Model<PendingManagerActionDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreatePendingManagerActionData): Promise<PendingManagerActionRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.MANAGER_ACTION, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      manager: data.managerId,
      managerName: data.managerName,
      permission: data.permission,
      targetType: data.targetType,
      targetId: data.targetId,
      summary: data.summary,
      payload: data.payload,
      status: 'pending',
    });
    return created.toObject();
  }

  findById(id: string): Promise<PendingManagerActionRecord | null> {
    return this.model.findById(id).lean();
  }

  async listForAgency(
    agencyId: string,
    filters: ListPendingManagerActionFilters,
  ): Promise<{ data: PendingManagerActionRecord[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const match: Record<string, unknown> = { agency: agencyId };
    if (filters.status) match.status = filters.status;
    if (filters.managerId) match.manager = filters.managerId;

    const [data, total] = await Promise.all([
      this.model
        .find(match)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.model.countDocuments(match),
    ]);
    return { data, total };
  }

  async decide(
    id: string,
    status: 'approved' | 'rejected',
    decidedBy: string,
    decidedByName: string,
    rejectionReason: string | null,
  ): Promise<PendingManagerActionRecord | null> {
    return this.model
      .findByIdAndUpdate(
        id,
        { status, decidedBy, decidedByName, decidedAt: new Date(), rejectionReason },
        { new: true },
      )
      .lean();
  }
}
