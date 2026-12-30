import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { MailModule } from '../../common/mail/mail.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { CylinderProblemsModule } from '../cylinder-problems/cylinder-problems.module';
import { DeliveryPhotosModule } from '../delivery-photos/delivery-photos.module';
import { IntelligenceModule } from '../intelligence/intelligence.module';
import { ManagerActionsModule } from '../manager-actions/manager-actions.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { AccountDeletionController } from './account-deletion.controller';
import { AccountDeletionScheduler } from './account-deletion.scheduler';
import { AccountDeletionService } from './account-deletion.service';
import { ACCOUNT_DELETION_REQUEST_REPOSITORY } from './repositories/account-deletion-request.repository';
import { MongooseAccountDeletionRequestRepository } from './repositories/account-deletion-request.repository.mongoose';
import {
  AccountDeletionRequest,
  AccountDeletionRequestSchema,
} from './schemas/account-deletion-request.schema';

// Depends on every module that stores personal data. Nothing imports it, so
// it can't start a cycle.
@Module({
  imports: [
    MongooseModule.forFeature([{ name: AccountDeletionRequest.name, schema: AccountDeletionRequestSchema }]),
    AgenciesModule,
    UsersModule,
    OrdersModule,
    NotificationsModule,
    AttendanceModule,
    ManagerActionsModule,
    IntelligenceModule,
    DeliveryPhotosModule,
    CylinderProblemsModule,
    IdentifiersModule,
    MailModule,
  ],
  controllers: [AccountDeletionController],
  providers: [
    AccountDeletionService,
    AccountDeletionScheduler,
    { provide: ACCOUNT_DELETION_REQUEST_REPOSITORY, useClass: MongooseAccountDeletionRequestRepository },
  ],
})
export class AccountDeletionModule {}
