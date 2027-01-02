import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { LedgerModule } from '../ledger/ledger.module';
import { OrdersModule } from '../orders/orders.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { EXPENSE_REPOSITORY } from './repositories/expense.repository';
import { MongooseExpenseRepository } from './repositories/expense.repository.mongoose';
import { Expense, ExpenseSchema } from './schemas/expense.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Expense.name, schema: ExpenseSchema }]),
    IdentifiersModule,
    OrdersModule,
    LedgerModule,
    WarehousesModule,
  ],
  controllers: [ExpensesController],
  providers: [ExpensesService, { provide: EXPENSE_REPOSITORY, useClass: MongooseExpenseRepository }],
})
export class ExpensesModule {}
