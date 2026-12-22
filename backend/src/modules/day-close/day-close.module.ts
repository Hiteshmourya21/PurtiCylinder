import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { DayCloseController } from './day-close.controller';
import { DayCloseService } from './day-close.service';
import { AGENT_HANDOVER_REPOSITORY } from './repositories/agent-handover.repository';
import { MongooseAgentHandoverRepository } from './repositories/agent-handover.repository.mongoose';
import { BUSINESS_DAY_REPOSITORY } from './repositories/business-day.repository';
import { MongooseBusinessDayRepository } from './repositories/business-day.repository.mongoose';
import { AgentHandover, AgentHandoverSchema } from './schemas/agent-handover.schema';
import { BusinessDay, BusinessDaySchema } from './schemas/business-day.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AgentHandover.name, schema: AgentHandoverSchema },
      { name: BusinessDay.name, schema: BusinessDaySchema },
    ]),
    OrdersModule,
    UsersModule,
    NotificationsModule,
    IdentifiersModule,
    PersistenceModule,
  ],
  controllers: [DayCloseController],
  providers: [
    DayCloseService,
    { provide: AGENT_HANDOVER_REPOSITORY, useClass: MongooseAgentHandoverRepository },
    { provide: BUSINESS_DAY_REPOSITORY, useClass: MongooseBusinessDayRepository },
  ],
  exports: [DayCloseService],
})
export class DayCloseModule {}
