import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { DELETED_USER_NAME } from '../../../common/utils/deleted-user.util';
import { AuditLogEntry, AuditLogEntryDocument } from '../schemas/audit-log-entry.schema';
import {
  AuditLogEntryRecord,
  AuditLogRepository,
  CreateAuditLogEntryData,
  ListAuditLogFilters,
} from './audit-log.repository';

@Injectable()
export class MongooseAuditLogRepository implements AuditLogRepository {
  constructor(
    @InjectModel(AuditLogEntry.name) private readonly model: Model<AuditLogEntryDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateAuditLogEntryData): Promise<AuditLogEntryRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.AUDIT_LOG_ENTRY, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      manager: data.managerId,
      managerName: data.managerName,
      permission: data.permission,
      targetType: data.targetType,
      targetId: data.targetId,
      summary: data.summary,
      status: data.status,
      decidedBy: data.decidedBy ?? null,
      decidedByName: data.decidedByName ?? null,
      relatedPendingActionId: data.relatedPendingActionId ?? null,
    });
    return created.toObject();
  }

  async eraseUser(agencyId: string, userId: string): Promise<void> {
    await this.model.updateMany(
      { agency: agencyId, manager: userId },
      { $set: { managerName: DELETED_USER_NAME } },
    );
    await this.model.updateMany(
      { agency: agencyId, decidedBy: userId },
      { $set: { decidedByName: DELETED_USER_NAME } },
    );
    await this.model.updateMany(
      { agency: agencyId, targetType: 'user', targetId: userId },
      { $set: { summary: `Update profile for ${DELETED_USER_NAME}` } },
    );
  }

  async listForAgency(
    agencyId: string,
    filters: ListAuditLogFilters,
  ): Promise<{ data: AuditLogEntryRecord[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const match: Record<string, unknown> = { agency: agencyId };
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
}
