import { OrdersService } from './orders.service';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';

const { CASH, UPI, CREDIT, ADVANCE } = PaymentMethod;
const refused = (code: string) => ({ response: { code } });
const admin: any = { userId: 'admin-1', role: Role.ADMIN, agencyId: 'agency-1' };

// 10 cylinders at 1,000 each.
function build(opts: { order?: any; balance?: number; noUdhar?: boolean } = {}) {
  let balance = opts.balance ?? 0;
  let order: any = {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: 'agent-1',
    status: OrderStatus.IN_TRANSIT,
    originQuantity: { '19': 10 },
    quantity: { '19': 10 },
    unitPrices: { '19': 1000 },
    totalAmount: 10000,
    amountCollected: 0,
    amountRemaining: 10000,
    pendingRepaymentAmount: 0,
    deliveryOtp: null,
    ...opts.order,
  };
  const ordersRepo = {
    addPayment: jest.fn(async (_id: string, _payment: any) => {}),
    findById: jest.fn(async () => order),
    update: jest.fn(async (_id: string, patch: any) => (order = { ...order, ...patch })),
  };
  const usersService = {
    findByIdOrThrow: jest.fn(async (id: string) =>
      id === 'agent-1'
        ? { _id: id, filledInventory: { '19': 20 }, emptyInventory: {} }
        : { _id: id, udharBalanceCache: balance, udharLimit: 50000 },
    ),
    assertManagerAllowed: jest.fn(async () => {}),
    setInventory: jest.fn(async () => {}),
    listByAgency: jest.fn(async () => []),
  };
  const move = jest.fn(async (params: any) => {
    balance += params.amount;
    return { exceededLimit: false };
  });
  const ledger = {
    chargeOrderToCredit: jest.fn(move),
    useAdvance: jest.fn(move),
    recordRepayment: jest.fn(async (params: any) => {
      balance -= params.amount;
    }),
  };
  const service = new OrdersService(
    ordersRepo as any,
    { create: jest.fn(async () => ({})) } as any,
    { create: jest.fn(async () => ({})) } as any,
    {
      assertUdharAllowed: jest.fn(async () => {
        if (opts.noUdhar) throw new Error('UDHAR_NOT_ON_PLAN');
      }),
      isSwitchedOff: jest.fn(async () => opts.noUdhar ?? false),
    } as any,
    usersService as any,
    { getLowStockSummary: jest.fn(async () => []) } as any,
    ledger as any,
    { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) } as any,
    {} as any,
    {} as any,
    { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) } as any,
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  const deliver = (qty: number, payments?: { amount: number; method?: PaymentMethod }[]): Promise<any> =>
    service.deliver('agency-1', 'order-1', 'agent-1', {
      deliveredQuantity: { '19': qty },
      payments,
      otp: order.deliveryOtp ?? undefined,
    });
  const recorded = () => ordersRepo.addPayment.mock.calls.map(([, p]) => [p.method, p.amount]);
  return { service, deliver, recorded, ordersRepo, ledger, usersService, balance: () => balance };
}

describe('OrdersService.deliver: several payments', () => {
  it('records 3,000 UPI, 2,000 cash and 5,000 udhar on one order of 10,000', async () => {
    const built = build();
    const saved = await built.deliver(10, [
      { amount: 3000, method: UPI },
      { amount: 2000, method: CASH },
      { amount: 5000, method: CREDIT },
    ]);
    expect(saved).toMatchObject({
      amountCollected: 10000,
      amountRemaining: 0,
      paymentStatus: PaymentStatus.PAID,
      status: OrderStatus.DELIVERED,
    });
    expect(built.recorded()).toEqual([
      [UPI, 3000],
      [CASH, 2000],
      [CREDIT, 5000],
    ]);
    expect(built.balance()).toBe(5000);
    const times = built.ordersRepo.addPayment.mock.calls.map(([, p]) => p.collectedAt.getTime());
    expect(new Set(times).size).toBe(3);
  });

  it('refuses more than the order still owes, whichever way it is split', async () => {
    const built = build();
    await expect(
      built.deliver(10, [
        { amount: 9000, method: UPI },
        { amount: 1000.5, method: CASH },
      ]),
    ).rejects.toMatchObject(refused('PAYMENT_EXCEEDS_DUE'));
    expect(built.usersService.setInventory).not.toHaveBeenCalled();
  });

  it('adds up paise without drifting', async () => {
    const built = build({ order: { totalAmount: 0.3, amountRemaining: 0.3, unitPrices: { '19': 0.03 } } });
    await expect(
      built.deliver(10, [
        { amount: 0.1, method: UPI },
        { amount: 0.2, method: CASH },
      ]),
    ).resolves.toMatchObject({ amountRemaining: 0, paymentStatus: PaymentStatus.PAID });
  });

  it('refuses to save when the order changed since it was read', async () => {
    const built = build();
    const seen = await built.ordersRepo.findById();
    built.ordersRepo.findById
      .mockResolvedValueOnce(seen)
      .mockResolvedValueOnce({ ...seen, status: OrderStatus.DELIVERED });
    await expect(built.deliver(10, [{ amount: 10000, method: CASH }])).rejects.toMatchObject(
      refused('ORDER_CHANGED'),
    );
  });
});

describe('OrdersService.deliver: paid ahead for cylinders that come later', () => {
  it('takes the full price with 6 of 10, and asks for nothing when the rest arrives', async () => {
    const built = build();
    await expect(built.deliver(6, [{ amount: 10000, method: CASH }])).resolves.toMatchObject({
      status: OrderStatus.PARTIAL_DELIVERY,
      amountRemaining: 0,
    });
    await expect(built.deliver(4)).resolves.toMatchObject({ status: OrderStatus.DELIVERED });
    expect(built.recorded()).toEqual([[CASH, 10000]]);
  });

  it('asks for a payment only once the cylinders are worth more than was paid', async () => {
    const built = build();
    await built.deliver(6, [{ amount: 8000, method: CASH }]);
    await expect(built.deliver(2)).resolves.toMatchObject({ amountRemaining: 2000 });
    await expect(built.deliver(1)).rejects.toMatchObject(refused('DELIVERY_PAYMENT_REQUIRED'));
  });
});

describe('An advance in the khata', () => {
  it('comes from paying for 10 and keeping 6, and pays for the next order first', async () => {
    const first = build({
      order: { status: OrderStatus.PARTIAL_DELIVERY, quantity: { '19': 4 }, amountCollected: 10000 },
    });
    await first.service.completePartial('agency-1', 'order-1', admin, {
      reason: 'customer_does_not_need' as any,
    });
    expect(first.balance()).toBe(-4000);

    const next = build({ balance: -4000 });
    await next.deliver(10, [
      { amount: 5000, method: CASH },
      { amount: 5000, method: CREDIT },
    ]);
    expect(next.recorded()).toEqual([
      [CASH, 5000],
      [ADVANCE, 4000],
      [CREDIT, 1000],
    ]);
    expect(next.balance()).toBe(1000);
  });

  it('can be used by an agency without udhar, but only as far as it goes', async () => {
    const enough = build({ balance: -10000, noUdhar: true });
    await enough.deliver(10, [{ amount: 10000 }]);
    expect(enough.recorded()).toEqual([[ADVANCE, 10000]]);

    const short = build({ balance: -4000, noUdhar: true });
    await expect(short.deliver(10, [{ amount: 10000 }])).rejects.toThrow('UDHAR_NOT_ON_PLAN');
    expect(short.usersService.setInventory).not.toHaveBeenCalled();
  });

  it('is used before udhar when the office closes an order, next to several payments', async () => {
    const order = {
      status: OrderStatus.DELIVERED,
      quantity: { '19': 0 },
      amountCollected: 4000,
      amountRemaining: 6000,
    };
    const built = build({ order, balance: -1500 });
    await built.service.verifyAdmin('agency-1', 'order-1', 'admin-1', admin, false, [
      { amount: 1000, method: CASH },
      { amount: 2000, method: UPI },
    ]);
    expect(built.recorded()).toEqual([
      [CASH, 1000],
      [UPI, 2000],
      [ADVANCE, 1500],
      [CREDIT, 1500],
    ]);
    expect(built.balance()).toBe(1500);
    await expect(
      build({ order }).service.verifyAdmin('agency-1', 'order-1', 'admin-1', admin, false, [
        { amount: 4000, method: CASH },
        { amount: 2001, method: UPI },
      ]),
    ).rejects.toMatchObject(refused('SETTLEMENT_EXCEEDS_DUE'));
  });
});

describe('OrdersService.getDetailForUser: advance', () => {
  it('tells what is paid ahead, never what the customer owes', async () => {
    const detail = async (udharBalanceCache: number) => {
      const { service, ordersRepo } = build();
      (ordersRepo as any).findByIdWithFullRelations = jest.fn(async () => ({
        _id: 'order-1',
        agency: 'agency-1',
        consumer: { _id: 'consumer-1', name: 'A', udharBalanceCache },
        deliveryAgent: { _id: 'agent-1' },
      }));
      return service.getDetailForUser('order-1', 'agency-1', {
        userId: 'agent-1',
        role: Role.DELIVERY_AGENT,
      } as any) as Promise<any>;
    };
    expect(await detail(-3200)).toMatchObject({ customerAdvance: 3200 });
    const owing = await detail(900);
    expect(owing.customerAdvance).toBe(0);
    expect(owing.consumer).toEqual({ _id: 'consumer-1', name: 'A' });
  });
});
