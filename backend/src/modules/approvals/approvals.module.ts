import { Module } from '@nestjs/common';
import { AgenciesModule } from '../agencies/agencies.module';
import { CylinderProblemsModule } from '../cylinder-problems/cylinder-problems.module';
import { DayCloseModule } from '../day-close/day-close.module';
import { ManagerActionsModule } from '../manager-actions/manager-actions.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { PickupRequestsModule } from '../pickup-requests/pickup-requests.module';
import { UsersModule } from '../users/users.module';
import { ApprovalsController } from './approvals.controller';
import { ApprovalsService } from './approvals.service';

@Module({
  imports: [
    AgenciesModule,
    UsersModule,
    OrdersModule,
    ManagerActionsModule,
    CylinderProblemsModule,
    DayCloseModule,
    PickupRequestsModule,
    NotificationsModule,
  ],
  controllers: [ApprovalsController],
  providers: [ApprovalsService],
})
export class ApprovalsModule {}
