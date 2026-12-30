import { Module } from '@nestjs/common';
import { AgenciesModule } from '../agencies/agencies.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { CylinderProblemsModule } from '../cylinder-problems/cylinder-problems.module';
import { DayCloseModule } from '../day-close/day-close.module';
import { LedgerModule } from '../ledger/ledger.module';
import { ManagerActionsModule } from '../manager-actions/manager-actions.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { PickupRequestsModule } from '../pickup-requests/pickup-requests.module';
import { UsersModule } from '../users/users.module';
import { MyDataController } from './my-data.controller';
import { MyDataService } from './my-data.service';

// Reads from every module that holds a person's data. Nothing imports it.
@Module({
  imports: [
    AgenciesModule,
    AttendanceModule,
    CylinderProblemsModule,
    DayCloseModule,
    LedgerModule,
    ManagerActionsModule,
    NotificationsModule,
    OrdersModule,
    PickupRequestsModule,
    UsersModule,
  ],
  controllers: [MyDataController],
  providers: [MyDataService],
})
export class MyDataModule {}
