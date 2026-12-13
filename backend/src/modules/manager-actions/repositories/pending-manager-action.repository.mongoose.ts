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
import { PiiCipher } from '../../../common/crypto/pii-cipher';
import { decryptPayloadPii, encryptPayloadPii } from './pending-payload-pii';

@Injectable()
export class MongoosePendingManagerActionRepository implements PendingManagerActionRepository {
  constructor(
    @InjectModel(PendingManagerAction.name) private readonly model: Model<PendingManagerActionDocument>,
    private readonly idGenerator: IdGeneratorService,
    private readonly cipher: PiiCipher,
  ) {}

  private read<T extends PendingManagerActionRecord>(record: T): T {
    return { ...record, payload: decryptPayloadPii(record.payload, this.cipher) };
  }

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
      payload: encryptPayloadPii(data.payload, this.cipher),
      status: 'pending',
    });
    return this.read(created.toObject());
  }

  async findById(id: string): Promise<PendingManagerActionRecord | null> {
    const record = await this.model.findById(id).lean();
    return record ? this.read(record) : null;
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
    return { data: data.map((record) => this.read(record)), total };
  }

  async decide(
    id: string,
    status: 'approved' | 'rejected',
    decidedBy: string,
    decidedByName: string,
    rejectionReason: string | null,
  ): Promise<PendingManagerActionRecord | null> {
    const record = await this.model
      .findByIdAndUpdate(
        id,
        { status, decidedBy, decidedByName, decidedAt: new Date(), rejectionReason },
        { new: true },
      )
      .lean();
    return record ? this.read(record) : null;
  }
}
