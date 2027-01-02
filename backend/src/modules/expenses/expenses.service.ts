import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { indiaDate, indiaDayStart } from '../../common/utils/india-date.util';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { LedgerService } from '../ledger/ledger.service';
import { AgentCashService } from '../orders/services/agent-cash.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { ExpenseCategory } from './schemas/expense.schema';
import { CreateExpenseDto } from './expense.dto';
import { EXPENSE_REPOSITORY, ExpenseRepository } from './repositories/expense.repository';

const MAX_LISTED = 500;

/** The first day of the month after `month` (YYYY-MM). */
function nextMonthStart(month: string): string {
  const [year, number] = month.split('-').map(Number);
  // Months count from 0 here, so `number` is already the next one.
  return new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 10);
}

type CategorySum = { category: ExpenseCategory; amount: number; count: number };

function addCylinderCost(rows: CategorySum[], paid: { paid: number }[]): CategorySum[] {
  if (paid.length === 0) return rows;
  const typed = rows.find((row) => row.category === ExpenseCategory.CYLINDERS);
  return [
    {
      category: ExpenseCategory.CYLINDERS,
      amount: (typed?.amount ?? 0) + paid.reduce((sum, row) => sum + row.paid, 0),
      count: (typed?.count ?? 0) + paid.length,
    },
    ...rows.filter((row) => row !== typed),
  ].sort((a, b) => b.amount - a.amount);
}

@Injectable()
export class ExpensesService {
  constructor(
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    private readonly payments: AgentCashService,
    private readonly ledger: LedgerService,
    private readonly warehouses: WarehousesService,
  ) {}

  async create(agencyId: string, userId: string, dto: CreateExpenseDto, now = new Date()) {
    // A mistyped year would hide the expense in a month nobody opens.
    if (dto.date > indiaDate(now)) {
      throw new ConflictAppException('EXPENSE_DATE_IN_FUTURE', 'Choose today or an earlier day.');
    }
    return this.expenses.create({
      agency: agencyId,
      date: dto.date,
      category: dto.category,
      amount: dto.amount,
      note: dto.note?.trim() || null,
      createdBy: userId,
    });
  }

  async remove(agencyId: string, id: string): Promise<{ success: true }> {
    const expense = await this.expenses.findById(id);
    if (!expense) throw new NotFoundAppException('EXPENSE_NOT_FOUND', 'This expense no longer exists.');
    assertSameAgency(expense.agency, agencyId, 'EXPENSE_NOT_IN_AGENCY');
    await this.expenses.delete(agencyId, id);
    return { success: true };
  }

  /**
   * Money that came in and went out in one Indian calendar month. Counted when
   * it changes hands: a sale on udhar counts once the customer pays. What was
   * paid to the factory comes from the stock movements, so it is entered once.
   */
  async getMonth(agencyId: string, month: string) {
    const [first, next] = [`${month}-01`, nextMonthStart(month)];
    const [from, before] = [indiaDayStart(first), indiaDayStart(next)];
    const [orders, udhar, typed, expenses, factory] = await Promise.all([
      this.payments.moneyTaken(agencyId, from, before),
      this.ledger.sumRepayments(agencyId, from, before),
      this.expenses.sumByCategory(agencyId, first, next),
      this.expenses.list(agencyId, first, next, MAX_LISTED),
      this.warehouses.listFactoryPayments(agencyId, from, before),
    ]);
    const paid = factory.filter((payment) => payment.paid > 0);
    const refunds = factory.reduce((sum, payment) => sum + payment.refund, 0);
    const byCategory = addCylinderCost(typed, paid);
    const fromStock = paid.map(({ _id, at, type, paid: amount, note }) => ({
      _id,
      date: indiaDate(at),
      category: ExpenseCategory.CYLINDERS,
      amount,
      note: note ?? null,
      // Changed only on the Stock page, never here.
      movement: type,
    }));
    const spent = byCategory.reduce((sum, row) => sum + row.amount, 0);
    return {
      month,
      moneyIn: { orders, udhar, refunds, total: orders + udhar + refunds },
      moneyOut: { byCategory, total: spent },
      left: orders + udhar + refunds - spent,
      expenses: [...expenses, ...fromStock].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    };
  }
}
