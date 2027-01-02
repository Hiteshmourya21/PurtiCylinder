import { PaymentMethod } from '../../common/enums/order-status.enum';
import { LedgerService } from './ledger.service';

function setup(customerAgency = 'ag1', allowed?: boolean) {
  const ledger = { create: jest.fn(async (entry: object) => ({ _id: 'l1', ...entry })) };
  const users = {
    findByIdOrThrow: jest.fn(async () => ({
      _id: 'c1',
      agency: customerAgency,
      udharBalanceCache: 100,
      udharLimit: null,
    })),
    findByIdScopedOrThrow: jest.fn(async () => ({ _id: 'c1', role: 'consumer' })),
    setUdharBalance: jest.fn(),
  };
  const unitOfWork = { runInTransaction: (run: (ctx: object) => unknown) => run({}) };
  const agencies = { findByIdOrThrow: jest.fn(async () => ({ config: { agentsCanCollectUdhar: allowed } })) };
  const notifications = { create: jest.fn(async (_message: object) => ({})) };
  const service = new LedgerService(
    ledger as never,
    users as never,
    agencies as never,
    notifications as never,
    unitOfWork as never,
  );
  return { service, ledger, users, notifications };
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

describe('LedgerService.collectByAgent', () => {
  const taken = {
    agencyId: 'ag1',
    agentId: 'a1',
    customerId: 'c1',
    amount: 60,
    method: PaymentMethod.CASH,
  } as const;

  it('lowers the udhar, keeps who took it, and tells the customer', async () => {
    const { service, ledger, users, notifications } = setup();
    await service.collectByAgent(taken);
    expect(ledger.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: -60, method: 'cash', collectedBy: 'a1', createdBy: 'a1' }),
      expect.anything(),
    );
    expect(users.setUdharBalance).toHaveBeenCalledWith('c1', 40, expect.anything());
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: 'c1', message: expect.stringContaining('₹40') }),
    );
  });

  it('never takes more than the customer owes', async () => {
    const { service, ledger } = setup();
    await expect(service.collectByAgent({ ...taken, amount: 100.5 })).rejects.toMatchObject({
      response: { code: 'MORE_THAN_UDHAR' },
    });
    expect(ledger.create).not.toHaveBeenCalled();
    await expect(service.collectByAgent({ ...taken, amount: 100 })).resolves.toBeDefined();
  });

  it('can be switched off, and a failed message does not undo it', async () => {
    const off = setup('ag1', false);
    await expect(off.service.collectByAgent(taken)).rejects.toMatchObject({
      response: { code: 'COLLECTING_UDHAR_OFF' },
    });
    const on = setup();
    jest.spyOn(on.service['logger'], 'warn').mockImplementation();
    on.notifications.create.mockRejectedValue(new Error('push is down'));
    await expect(on.service.collectByAgent(taken)).resolves.toBeDefined();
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
    const service = new LedgerService(ledger as never, {} as never, {} as never, {} as never, {} as never);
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
