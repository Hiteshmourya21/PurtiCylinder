import { Module } from '@nestjs/common';
import { DayCloseModule } from '../day-close/day-close.module';
import { LedgerModule } from '../ledger/ledger.module';
import { OrdersModule } from '../orders/orders.module';
import { MoneyHistoryController } from './money-history.controller';
import { MoneyHistoryService } from './money-history.service';

@Module({
  imports: [OrdersModule, LedgerModule, DayCloseModule],
  controllers: [MoneyHistoryController],
  providers: [MoneyHistoryService],
})
export class MoneyHistoryModule {}
