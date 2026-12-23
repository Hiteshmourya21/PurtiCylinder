import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Agency, AgencySchema } from '../agencies/schemas/agency.schema';
import { Order, OrderSchema } from '../orders/schemas/order.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { Warehouse, WarehouseSchema } from '../warehouses/schemas/warehouse.schema';
import { SYSTEM_STATS_REPOSITORY } from './repositories/system-stats.repository';
import { MongooseSystemStatsRepository } from './repositories/system-stats.repository.mongoose';
import { SystemStatsController } from './system-stats.controller';
import { SystemStatsService } from './system-stats.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Agency.name, schema: AgencySchema },
      { name: Order.name, schema: OrderSchema },
      { name: User.name, schema: UserSchema },
      { name: Warehouse.name, schema: WarehouseSchema },
    ]),
  ],
  controllers: [SystemStatsController],
  providers: [
    SystemStatsService,
    { provide: SYSTEM_STATS_REPOSITORY, useClass: MongooseSystemStatsRepository },
  ],
})
export class SystemStatsModule {}
