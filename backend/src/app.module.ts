import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import configuration from './config/configuration';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { HealthController } from './health.controller';
import { CryptoModule } from './common/crypto/crypto.module';
import { AuthModule } from './modules/auth/auth.module';
import { AgenciesModule } from './modules/agencies/agencies.module';
import { PlansModule } from './modules/plans/plans.module';
import { AddOnsModule } from './modules/add-ons/add-ons.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { UsersModule } from './modules/users/users.module';
import { OrdersModule } from './modules/orders/orders.module';
import { CustomerImportModule } from './modules/customer-import/customer-import.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { CylinderProblemsModule } from './modules/cylinder-problems/cylinder-problems.module';
import { PickupRequestsModule } from './modules/pickup-requests/pickup-requests.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { PerformanceTargetsModule } from './modules/performance-targets/performance-targets.module';
import { IntelligenceModule } from './modules/intelligence/intelligence.module';
import { DeliverySlaModule } from './modules/delivery-sla/delivery-sla.module';
import { InventoryAdjustmentsModule } from './modules/inventory-adjustments/inventory-adjustments.module';
import { ManagerActionsModule } from './modules/manager-actions/manager-actions.module';
import { MoneyHistoryModule } from './modules/money-history/money-history.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { DayCloseModule } from './modules/day-close/day-close.module';
import { DailySummaryModule } from './modules/daily-summary/daily-summary.module';
import { MyDataModule } from './modules/my-data/my-data.module';
import { SearchModule } from './modules/search/search.module';
import { AccountDeletionModule } from './modules/account-deletion/account-deletion.module';
import { PublicOffersModule } from './modules/public-offers/public-offers.module';
import { DeliveryPhotosModule } from './modules/delivery-photos/delivery-photos.module';
import { MapsModule } from './modules/maps/maps.module';
import { SystemStatsModule } from './modules/system-stats/system-stats.module';
import { DemoRequestsModule } from './modules/demo-requests/demo-requests.module';
import { THROTTLERS } from './common/throttling/limits';
import { CylinderStockModule } from './modules/cylinder-stock/cylinder-stock.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { ManagerApprovalsModule } from './modules/manager-approvals/manager-approvals.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    CryptoModule,
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({ uri: config.get<string>('mongoUrl') }),
    }),
    ThrottlerModule.forRoot(THROTTLERS),
    // No Redis/Bull — a single backend instance, matching the rest of the
    // architecture (see the realtime sockets architecture doc). Cron jobs
    // live in the module that owns the domain (delivery-sla, attendance,
    // intelligence), never here.
    ScheduleModule.forRoot(),
    AuthModule,
    AgenciesModule,
    PlansModule,
    AddOnsModule,
    WarehousesModule,
    UsersModule,
    OrdersModule,
    LedgerModule,
    CustomerImportModule,
    AnalyticsModule,
    NotificationsModule,
    DeliveryModule,
    PickupRequestsModule,
    CylinderProblemsModule,
    AttendanceModule,
    PerformanceTargetsModule,
    IntelligenceModule,
    DeliverySlaModule,
    InventoryAdjustmentsModule,
    ManagerActionsModule,
    ManagerApprovalsModule,
    ApprovalsModule,
    CylinderStockModule,
    DemoRequestsModule,
    SystemStatsModule,
    MapsModule,
    DeliveryPhotosModule,
    PublicOffersModule,
    DayCloseModule,
    MoneyHistoryModule,
    ExpensesModule,
    DailySummaryModule,
    SearchModule,
    AccountDeletionModule,
    MyDataModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
