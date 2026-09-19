import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Order, OrderSchema } from '../orders/schemas/order.schema';
import { OrderEvent, OrderEventSchema } from '../orders/schemas/order-event.schema';
import { LedgerEntry, LedgerEntrySchema } from '../ledger/schemas/ledger-entry.schema';
import {
  InventoryAdjustment,
  InventoryAdjustmentSchema,
} from '../inventory-adjustments/schemas/inventory-adjustment.schema';
import { InsightAction, InsightActionSchema } from './schemas/insight-action.schema';
import { AgenciesModule } from '../agencies/agencies.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { LedgerModule } from '../ledger/ledger.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { UsersModule } from '../users/users.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { PerformanceTargetsModule } from '../performance-targets/performance-targets.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { INTELLIGENCE_REPOSITORY } from './repositories/intelligence.repository';
import { MongooseIntelligenceRepository } from './repositories/intelligence.repository.mongoose';
import { INSIGHT_ACTION_REPOSITORY } from './repositories/insight-action.repository';
import { MongooseInsightActionRepository } from './repositories/insight-action.repository.mongoose';
import { IntelligenceActionsService } from './intelligence-actions.service';
import { IntelligenceReportService } from './intelligence-report.service';
import { IntelligenceScheduler } from './intelligence.scheduler';
import { IntelligenceController } from './intelligence.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: OrderEvent.name, schema: OrderEventSchema },
      { name: LedgerEntry.name, schema: LedgerEntrySchema },
      { name: InventoryAdjustment.name, schema: InventoryAdjustmentSchema },
      { name: InsightAction.name, schema: InsightActionSchema },
    ]),
    AgenciesModule,
    AnalyticsModule,
    LedgerModule,
    WarehousesModule,
    UsersModule,
    AttendanceModule,
    PerformanceTargetsModule,
    IdentifiersModule,
  ],
  controllers: [IntelligenceController],
  providers: [
    IntelligenceReportService,
    IntelligenceActionsService,
    IntelligenceScheduler,
    { provide: INTELLIGENCE_REPOSITORY, useClass: MongooseIntelligenceRepository },
    { provide: INSIGHT_ACTION_REPOSITORY, useClass: MongooseInsightActionRepository },
  ],
  exports: [IntelligenceActionsService],
})
export class IntelligenceModule {}
