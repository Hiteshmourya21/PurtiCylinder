import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PickupRequest, PickupRequestSchema } from './schemas/pickup-request.schema';
import { PickupRequestsService } from './pickup-requests.service';
import { PickupRequestsController } from './pickup-requests.controller';
import { UsersModule } from '../users/users.module';
import { OrdersModule } from '../orders/orders.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: PickupRequest.name, schema: PickupRequestSchema }]),
    UsersModule,
    OrdersModule,
    NotificationsModule,
  ],
  controllers: [PickupRequestsController],
  providers: [PickupRequestsService],
})
export class PickupRequestsModule {}
