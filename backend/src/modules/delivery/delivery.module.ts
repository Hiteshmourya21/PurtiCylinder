import { Module } from '@nestjs/common';
import { DeliveryController } from './delivery.controller';
import { UsersModule } from '../users/users.module';
import { OrdersModule } from '../orders/orders.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { AgenciesModule } from '../agencies/agencies.module';

@Module({
  imports: [UsersModule, OrdersModule, WarehousesModule, AgenciesModule],
  controllers: [DeliveryController],
})
export class DeliveryModule {}
