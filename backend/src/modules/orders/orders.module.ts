import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Order, OrderSchema } from './schemas/order.schema';
import { CylinderTransaction, CylinderTransactionSchema } from './schemas/cylinder-transaction.schema';
import { OrderEvent, OrderEventSchema } from './schemas/order-event.schema';
import { TaxInvoice, TaxInvoiceSchema } from './schemas/tax-invoice.schema';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { TaxInvoiceService } from './services/tax-invoice.service';
import { AgentSuggestionService } from './services/agent-suggestion.service';
import { AgentCashService } from './services/agent-cash.service';
import { DispatchBoardService } from './services/dispatch-board.service';
import { OrderRatingService } from './services/order-rating.service';
import { RefillDueService } from './services/refill-due.service';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { LedgerModule } from '../ledger/ledger.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { ORDER_REPOSITORY } from './repositories/order.repository';
import { MongooseOrderRepository } from './repositories/order.repository.mongoose';
import { CYLINDER_TRANSACTION_REPOSITORY } from './repositories/cylinder-transaction.repository';
import { MongooseCylinderTransactionRepository } from './repositories/cylinder-transaction.repository.mongoose';
import { AtTheDoorService } from './services/at-the-door.service';
import { DoorLocationService } from './services/door-location.service';
import { ORDER_EVENT_REPOSITORY } from './repositories/order-event.repository';
import { MongooseOrderEventRepository } from './repositories/order-event.repository.mongoose';
import { TAX_INVOICE_REPOSITORY } from './repositories/tax-invoice.repository';
import { MongooseTaxInvoiceRepository } from './repositories/tax-invoice.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: CylinderTransaction.name, schema: CylinderTransactionSchema },
      { name: OrderEvent.name, schema: OrderEventSchema },
      { name: TaxInvoice.name, schema: TaxInvoiceSchema },
    ]),
    AgenciesModule,
    UsersModule,
    WarehousesModule,
    LedgerModule,
    NotificationsModule,
    AttendanceModule,
    IdentifiersModule,
    PersistenceModule,
  ],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    AgentSuggestionService,
    AgentCashService,
    DispatchBoardService,
    RefillDueService,
    OrderRatingService,
    AtTheDoorService,
    DoorLocationService,
    { provide: ORDER_REPOSITORY, useClass: MongooseOrderRepository },
    { provide: CYLINDER_TRANSACTION_REPOSITORY, useClass: MongooseCylinderTransactionRepository },
    { provide: ORDER_EVENT_REPOSITORY, useClass: MongooseOrderEventRepository },
    TaxInvoiceService,
    { provide: TAX_INVOICE_REPOSITORY, useClass: MongooseTaxInvoiceRepository },
  ],
  exports: [TaxInvoiceService, OrdersService, AgentCashService, DispatchBoardService, AtTheDoorService],
})
export class OrdersModule {}
