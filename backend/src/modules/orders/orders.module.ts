import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Order, OrderSchema } from './schemas/order.schema';
import { CylinderTransaction, CylinderTransactionSchema } from './schemas/cylinder-transaction.schema';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { LedgerModule } from '../ledger/ledger.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: CylinderTransaction.name, schema: CylinderTransactionSchema },
    ]),
    AgenciesModule,
    UsersModule,
    WarehousesModule,
    LedgerModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
