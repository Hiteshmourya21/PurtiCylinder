import { Inject, Injectable } from '@nestjs/common';
import {
  AUDIT_LOG_REPOSITORY,
  AuditLogRepository,
  CreateAuditLogEntryData,
  ListAuditLogFilters,
} from './repositories/audit-log.repository';

/**
 * Append-only "what did this manager do" trail — see AuditLogEntry's own
 * comment for why it's append-only and manager-only. `record()` is the
 * single choke point every gated call site (and ManagerApprovalsService's
 * approve/reject) writes through.
 */
@Injectable()
export class AuditLogService {
  constructor(@Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository) {}

  record(data: CreateAuditLogEntryData) {
    return this.auditLog.create(data);
  }

  eraseUser(agencyId: string, userId: string) {
    return this.auditLog.eraseUser(agencyId, userId);
  }

  async listForAgency(agencyId: string, filters: ListAuditLogFilters) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const { data, total } = await this.auditLog.listForAgency(agencyId, { ...filters, page, limit });
    return { data, total, page, limit };
  }
}
