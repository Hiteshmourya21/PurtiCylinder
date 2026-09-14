import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Order, OrderSchema } from './schemas/order.schema';
import { CylinderTransaction, CylinderTransactionSchema } from './schemas/cylinder-transaction.schema';
import { OrderEvent, OrderEventSchema } from './schemas/order-event.schema';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { LedgerModule } from '../ledger/ledger.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: CylinderTransaction.name, schema: CylinderTransactionSchema },
      { name: OrderEvent.name, schema: OrderEventSchema },
    ]),
    AgenciesModule,
    UsersModule,
    WarehousesModule,
    LedgerModule,
    NotificationsModule,
    IdentifiersModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
