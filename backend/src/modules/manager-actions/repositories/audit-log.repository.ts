import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import { AuditLogEntry, AuditLogEntryStatus } from '../schemas/audit-log-entry.schema';
import { PendingManagerActionTargetType } from '../schemas/pending-manager-action.schema';

export type AuditLogEntryRecord = AuditLogEntry & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface CreateAuditLogEntryData {
  agencyId: string;
  managerId: string;
  managerName: string;
  permission: ManagerPermissionKey;
  targetType: PendingManagerActionTargetType;
  targetId: string | null;
  summary: string;
  status: AuditLogEntryStatus;
  decidedBy?: string | null;
  decidedByName?: string | null;
  relatedPendingActionId?: string | null;
}

export interface ListAuditLogFilters {
  managerId?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogRepository {
  create(data: CreateAuditLogEntryData): Promise<AuditLogEntryRecord>;
  /** Replaces this person's name. What was done, and when, stays. */
  eraseUser(agencyId: string, userId: string): Promise<void>;
  listForAgency(
    agencyId: string,
    filters: ListAuditLogFilters,
  ): Promise<{ data: AuditLogEntryRecord[]; total: number }>;
}

export const AUDIT_LOG_REPOSITORY = Symbol('AUDIT_LOG_REPOSITORY');
