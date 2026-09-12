import { Module } from '@nestjs/common';
import { DeliveryController } from './delivery.controller';
import { UsersModule } from '../users/users.module';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [UsersModule, OrdersModule],
  controllers: [DeliveryController],
})
export class DeliveryModule {}
