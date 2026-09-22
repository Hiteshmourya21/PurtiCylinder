import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PendingManagerAction, PendingManagerActionSchema } from './schemas/pending-manager-action.schema';
import { AuditLogEntry, AuditLogEntrySchema } from './schemas/audit-log-entry.schema';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PENDING_MANAGER_ACTION_REPOSITORY } from './repositories/pending-manager-action.repository';
import { MongoosePendingManagerActionRepository } from './repositories/pending-manager-action.repository.mongoose';
import { AUDIT_LOG_REPOSITORY } from './repositories/audit-log.repository';
import { MongooseAuditLogRepository } from './repositories/audit-log.repository.mongoose';
import { PendingManagerActionsService } from './pending-manager-actions.service';
import { AuditLogService } from './audit-log.service';

// Deliberately does NOT import UsersModule OR NotificationsModule —
// UsersService.update is itself one of the gated call sites (so UsersModule
// imports this module, and the reverse would cycle), and NotificationsModule
// transitively depends on UsersModule too (via RealtimeModule), so importing
// it here would recreate the exact same cycle one hop later. See
// PendingManagerActionsService's own comment for the full reasoning and
// what this costs (no push notification on submit, only on decide).
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PendingManagerAction.name, schema: PendingManagerActionSchema },
      { name: AuditLogEntry.name, schema: AuditLogEntrySchema },
    ]),
    IdentifiersModule,
  ],
  providers: [
    PendingManagerActionsService,
    AuditLogService,
    { provide: PENDING_MANAGER_ACTION_REPOSITORY, useClass: MongoosePendingManagerActionRepository },
    { provide: AUDIT_LOG_REPOSITORY, useClass: MongooseAuditLogRepository },
  ],
  exports: [PendingManagerActionsService, AuditLogService],
})
export class ManagerActionsModule {}
