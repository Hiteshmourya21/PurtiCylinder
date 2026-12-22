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
