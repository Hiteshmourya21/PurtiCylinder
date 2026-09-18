import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PerformanceTarget, PerformanceTargetSchema } from './schemas/performance-target.schema';
import { PerformanceTargetsService } from './performance-targets.service';
import { PerformanceTargetsController } from './performance-targets.controller';
import { AgenciesModule } from '../agencies/agencies.module';
import { OrdersModule } from '../orders/orders.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PERFORMANCE_TARGET_REPOSITORY } from './repositories/performance-target.repository';
import { MongoosePerformanceTargetRepository } from './repositories/performance-target.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: PerformanceTarget.name, schema: PerformanceTargetSchema }]),
    AgenciesModule,
    OrdersModule,
    AttendanceModule,
    IdentifiersModule,
  ],
  controllers: [PerformanceTargetsController],
  providers: [
    PerformanceTargetsService,
    { provide: PERFORMANCE_TARGET_REPOSITORY, useClass: MongoosePerformanceTargetRepository },
  ],
  exports: [PerformanceTargetsService],
})
export class PerformanceTargetsModule {}
