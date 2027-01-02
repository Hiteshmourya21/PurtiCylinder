import { PaymentMethod } from '../../common/enums/order-status.enum';
import { LedgerService } from './ledger.service';

function setup(customerAgency = 'ag1') {
  const ledger = { create: jest.fn(async (entry: object) => ({ _id: 'l1', ...entry })) };
  const users = {
    findByIdOrThrow: jest.fn(async () => ({
      _id: 'c1',
      agency: customerAgency,
      udharBalanceCache: 100,
      udharLimit: null,
    })),
    setUdharBalance: jest.fn(),
  };
  const unitOfWork = { runInTransaction: (run: (ctx: object) => unknown) => run({}) };
  const service = new LedgerService(ledger as never, users as never, unitOfWork as never);
  return { service, ledger, users };
}

const entry = { agencyId: 'ag1', customerId: 'c1', amount: 50, createdBy: 'owner' };

describe('LedgerService writes', () => {
  it('adds udhar to a customer of the same agency', async () => {
    const { service, users } = setup();
    await service.giveUdhar(entry);
    expect(users.setUdharBalance).toHaveBeenCalledWith('c1', 150, expect.anything());
  });

  it('takes a repayment from a customer of the same agency', async () => {
    const { service, users } = setup();
    await service.recordRepayment(entry);
    expect(users.setUdharBalance).toHaveBeenCalledWith('c1', 50, expect.anything());
  });

  it('keeps how a repayment was paid, and nothing for other entries', async () => {
    const { service, ledger } = setup();
    await service.recordRepayment({ ...entry, method: PaymentMethod.UPI });
    await service.giveUdhar(entry);
    expect(ledger.create.mock.calls.map(([saved]) => (saved as { method: unknown }).method)).toEqual([
      'upi',
      null,
    ]);
  });

  it.each(['giveUdhar', 'recordRepayment'] as const)(
    '%s refuses a customer of another agency and writes nothing',
    async (method) => {
      const { service, ledger, users } = setup('ag2');
      await expect(service[method](entry)).rejects.toMatchObject({
        response: { code: 'USER_NOT_IN_AGENCY' },
      });
      expect(ledger.create).not.toHaveBeenCalled();
      expect(users.setUdharBalance).not.toHaveBeenCalled();
    },
  );

  it('refuses to charge an order to another agency’s customer', async () => {
    const { service, ledger } = setup('ag2');
    await expect(service.chargeOrderToCredit({ ...entry, orderId: 'o1' })).rejects.toMatchObject({
      response: { code: 'USER_NOT_IN_AGENCY' },
    });
    expect(ledger.create).not.toHaveBeenCalled();
  });
});

describe('LedgerService period statement', () => {
  const from = new Date('2026-12-01');
  const to = new Date('2026-12-31');
  function statement(entries: object[], before: object | null = null) {
    const ledger = {
      listByCustomerInPeriod: jest.fn(async () => entries),
      findLastBefore: jest.fn(async () => before),
    };
    const service = new LedgerService(ledger as never, {} as never, {} as never);
    return { ledger, result: service.getPeriodStatement('ag1', 'c1', from, to) };
  }

  it('works out both balances from the entries, inside the caller’s agency', async () => {
    const { ledger, result } = statement([
      { amount: 500, balanceAfter: 700 },
      { amount: -300, balanceAfter: 400 },
    ]);
    expect(await result).toMatchObject({ openingBalance: 200, closingBalance: 400 });
    expect(ledger.listByCustomerInPeriod).toHaveBeenCalledWith('ag1', 'c1', from, to, 501);
    expect(ledger.findLastBefore).toHaveBeenCalledWith('ag1', 'c1', from);
  });

  it('carries the earlier balance through a period without entries', async () => {
    expect(await statement([], { balanceAfter: 250 }).result).toMatchObject({
      openingBalance: 250,
      closingBalance: 250,
    });
    expect(await statement([]).result).toMatchObject({ openingBalance: 0, closingBalance: 0 });
  });

  it('refuses a period too long to show whole', async () => {
    const many = Array.from({ length: 501 }, () => ({ amount: 1, balanceAfter: 1 }));
    await expect(statement(many).result).rejects.toMatchObject({ response: { code: 'STATEMENT_TOO_LONG' } });
  });
});
