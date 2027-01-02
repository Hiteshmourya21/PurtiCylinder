import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PickupRequest, PickupRequestSchema } from './schemas/pickup-request.schema';
import { PickupRequestsService } from './pickup-requests.service';
import { PickupRequestsController } from './pickup-requests.controller';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { OrdersModule } from '../orders/orders.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { PICKUP_REQUEST_REPOSITORY } from './repositories/pickup-request.repository';
import { MongoosePickupRequestRepository } from './repositories/pickup-request.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: PickupRequest.name, schema: PickupRequestSchema }]),
    AgenciesModule,
    UsersModule,
    OrdersModule,
    NotificationsModule,
    IdentifiersModule,
    PersistenceModule,
  ],
  controllers: [PickupRequestsController],
  providers: [
    PickupRequestsService,
    { provide: PICKUP_REQUEST_REPOSITORY, useClass: MongoosePickupRequestRepository },
  ],
  exports: [PickupRequestsService],
})
export class PickupRequestsModule {}
