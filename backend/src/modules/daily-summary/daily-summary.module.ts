import { Module } from '@nestjs/common';
import { MailModule } from '../../common/mail/mail.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { LedgerModule } from '../ledger/ledger.module';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { DailySummaryService } from './daily-summary.service';

@Module({
  imports: [MailModule, AgenciesModule, LedgerModule, OrdersModule, UsersModule, WarehousesModule],
  providers: [DailySummaryService],
})
export class DailySummaryModule {}
