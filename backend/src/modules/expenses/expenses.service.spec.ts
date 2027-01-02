import { ExpensesService } from './expenses.service';
import { ExpenseCategory } from './schemas/expense.schema';

function setup(expense: object | null = null) {
  const expenses = {
    create: jest.fn(async (data: object) => data),
    findById: jest.fn(async () => expense),
    delete: jest.fn(),
    sumByCategory: jest.fn(async () => [
      { category: 'cylinders', amount: 7000, count: 1 },
      { category: 'fuel', amount: 500, count: 2 },
    ]),
    list: jest.fn(async () => []),
  };
  const payments = { moneyTaken: jest.fn(async () => 6000) };
  const ledger = { sumRepayments: jest.fn(async () => 1000) };
  const warehouses = { listFactoryPayments: jest.fn(async (): Promise<object[]> => []) };
  return {
    warehouses,
    expenses,
    payments,
    service: new ExpensesService(expenses as never, payments as never, ledger as never, warehouses as never),
  };
}
const fuel = { category: ExpenseCategory.FUEL, amount: 500 };

describe('ExpensesService', () => {
  it('counts money in and out over the Indian month, also across a year end', async () => {
    const { service, payments, expenses } = setup();
    const result = await service.getMonth('ag1', '2026-12');
    expect(payments.moneyTaken).toHaveBeenCalledWith(
      'ag1',
      new Date('2026-11-30T18:30:00Z'),
      new Date('2026-12-31T18:30:00Z'),
    );
    expect(expenses.sumByCategory).toHaveBeenCalledWith('ag1', '2026-12-01', '2027-01-01');
    expect(result).toMatchObject({ moneyIn: { total: 7000 }, moneyOut: { total: 7500 }, left: -500 });
  });

  it('adds what was paid to the factory, and what it paid back', async () => {
    const { service, warehouses } = setup();
    warehouses.listFactoryPayments.mockResolvedValue([
      { _id: 'fm1', at: new Date('2026-12-31T18:29:00Z'), type: 'purchased', paid: 3000, refund: 0 },
      { _id: 'fm2', at: new Date('2026-12-05T06:00:00Z'), type: 'given_back', paid: 0, refund: 400 },
    ]);
    const result = await service.getMonth('ag1', '2026-12');
    expect(result).toMatchObject({
      moneyIn: { refunds: 400, total: 7400 },
      moneyOut: { total: 10500 },
      left: -3100,
    });
    expect(result.moneyOut.byCategory[0]).toEqual({ category: 'cylinders', amount: 10000, count: 2 });
    expect(result.expenses).toEqual([
      expect.objectContaining({ _id: 'fm1', date: '2026-12-31', movement: 'purchased' }),
    ]);
  });

  it('takes today in India, and refuses tomorrow', async () => {
    const { service } = setup();
    const lateEvening = new Date('2026-12-21T19:00:00Z'); // already the 22nd in India
    await expect(
      service.create('ag1', 'u1', { ...fuel, date: '2026-12-22' }, lateEvening),
    ).resolves.toMatchObject({
      agency: 'ag1',
      note: null,
    });
    await expect(
      service.create('ag1', 'u1', { ...fuel, date: '2026-12-23' }, lateEvening),
    ).rejects.toMatchObject({
      response: { code: 'EXPENSE_DATE_IN_FUTURE' },
    });
  });

  it('never deletes another agency’s expense', async () => {
    const { service, expenses } = setup({ _id: 'e1', agency: 'ag2' });
    await expect(service.remove('ag1', 'e1')).rejects.toMatchObject({
      response: { code: 'EXPENSE_NOT_IN_AGENCY' },
    });
    expect(expenses.delete).not.toHaveBeenCalled();
  });
});
