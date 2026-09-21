import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Order, OrderSchema } from '../orders/schemas/order.schema';
import { OrderEvent, OrderEventSchema } from '../orders/schemas/order-event.schema';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { IntelligenceModule } from '../intelligence/intelligence.module';
import { DELIVERY_SLA_REPOSITORY } from './repositories/delivery-sla.repository';
import { MongooseDeliverySlaRepository } from './repositories/delivery-sla.repository.mongoose';
import { DeliverySlaService } from './delivery-sla.service';
import { DeliverySlaController } from './delivery-sla.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: OrderEvent.name, schema: OrderEventSchema },
    ]),
    AgenciesModule,
    UsersModule,
    NotificationsModule,
    IntelligenceModule,
  ],
  controllers: [DeliverySlaController],
  providers: [
    DeliverySlaService,
    { provide: DELIVERY_SLA_REPOSITORY, useClass: MongooseDeliverySlaRepository },
  ],
})
export class DeliverySlaModule {}
