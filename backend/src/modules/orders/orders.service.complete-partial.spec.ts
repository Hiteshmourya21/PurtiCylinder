import { OrdersService } from './orders.service';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { OrderEventType } from './schemas/order-event.schema';
import { ClosedShortReason } from './dto/complete-partial.dto';

// 10 ordered at 1,800 each, 8 delivered.
function partialOrder(overrides: Record<string, any> = {}) {
  return {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: 'agent-1',
    sourceWarehouse: 'wh-1',
    status: OrderStatus.PARTIAL_DELIVERY,
    originQuantity: { '19': 10 },
    quantity: { '19': 2 },
    unitPrices: { '19': 1800 },
    totalAmount: 18000,
    amountCollected: 14400,
    amountRemaining: 3600,
    pendingRepaymentAmount: 0,
    paymentHistory: [],
    deliveryOtp: '1234',
    ...overrides,
  };
}

const admin: any = { userId: 'admin-1', role: Role.ADMIN, agencyId: 'agency-1' };
const manager: any = { userId: 'manager-1', role: Role.MANAGER, agencyId: 'agency-1' };
const dto = { reason: ClosedShortReason.CUSTOMER_DOES_NOT_NEED };

function build(
  order: any,
  opts: { balance?: number; limit?: number; truck?: number; approval?: boolean; noUdhar?: boolean } = {},
) {
  let balance = opts.balance ?? 0;
  const ordersRepo = {
    listLoadedQuantities: jest.fn(async () => []),
    findById: jest.fn(async () => order),
    update: jest.fn(async (_id: string, patch: any) => ({ ...order, ...patch })),
    addPayment: jest.fn(async () => {}),
  };
  const orderEvents = { create: jest.fn(async () => ({})) };
  const usersService = {
    assertManagerAllowed: jest.fn(async () => {}),
    managerActionRequiresApproval: jest.fn(async () => opts.approval ?? false),
    enqueueManagerAction: jest.fn(async () => ({ _id: 'pma-1' })),
    recordManagerAudit: jest.fn(async () => {}),
    findByIdOrThrow: jest.fn(async (id: string) =>
      id === 'agent-1'
        ? { _id: id, filledInventory: { '19': opts.truck ?? 2 } }
        : { _id: id, udharBalanceCache: balance, udharLimit: opts.limit ?? 50000 },
    ),
    setInventory: jest.fn(async () => {}),
  };
  const warehousesService = { recordMovement: jest.fn(async () => {}) };
  const ledgerService = {
    recordRepayment: jest.fn(async (p: any) => {
      balance -= p.amount;
    }),
    chargeOrderToCredit: jest.fn(async (p: any) => {
      balance += p.amount;
    }),
  };
  const notificationsService = { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) };
  const unitOfWork = { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) };
  const service = new OrdersService(
    ordersRepo as any,
    {} as any,
    orderEvents as any,
    { isSwitchedOff: jest.fn(async () => opts.noUdhar ?? false) } as any,
    usersService as any,
    warehousesService as any,
    ledgerService as any,
    notificationsService as any,
    {} as any,
    {} as any,
    unitOfWork as any,
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  return {
    service,
    ordersRepo,
    orderEvents,
    usersService,
    warehousesService,
    ledgerService,
    notificationsService,
  };
}

describe('OrdersService.completePartial', () => {
  it('completes 8 of 10, billing only what was delivered and keeping what was ordered', async () => {
    const { service, orderEvents, ledgerService, warehousesService } = build(partialOrder());
    const r: any = await service.completePartial('agency-1', 'order-1', admin, dto);

    expect(r).toMatchObject({
      status: OrderStatus.COMPLETED,
      isDone: true,
      originQuantity: { '19': 8 },
      quantity: { '19': 0 },
      totalAmount: 14400,
      amountRemaining: 0,
      paymentStatus: PaymentStatus.PAID,
      deliveryOtp: null,
      closedShort: {
        orderedQuantity: { '19': 10 },
        orderedTotal: 18000,
        undeliveredQuantity: { '19': 2 },
        reason: 'customer_does_not_need',
        closedBy: 'admin-1',
      },
    });
    expect(r.adminVerifiedAt).toBeInstanceOf(Date);
    expect(ledgerService.recordRepayment).not.toHaveBeenCalled();
    expect(warehousesService.recordMovement).not.toHaveBeenCalled();
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: OrderEventType.COMPLETED_PARTIAL }),
      'ctx',
    );
  });

  it('credits anything collected beyond the new bill, plus a pending repayment, to udhar', async () => {
    const { service, ledgerService } = build(
      partialOrder({ amountCollected: 18000, amountRemaining: 0, pendingRepaymentAmount: 500 }),
    );
    const r: any = await service.completePartial('agency-1', 'order-1', admin, dto);

    expect(ledgerService.recordRepayment).toHaveBeenCalledTimes(1);
    expect(ledgerService.recordRepayment).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: 'consumer-1', amount: 4100 }),
      'ctx',
    );
    expect(r).toMatchObject({ amountCollected: 14400, amountRemaining: 0, pendingRepaymentAmount: 0 });
  });

  it('moves what the new bill still owes to udhar, after what was settled', async () => {
    const { service, ledgerService } = build(partialOrder({ amountCollected: 10000 }));
    const r: any = await service.completePartial('agency-1', 'order-1', admin, {
      ...dto,
      settlement: { amount: 400, method: PaymentMethod.UPI },
    });
    expect(ledgerService.chargeOrderToCredit).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: 'consumer-1', amount: 4000 }),
      'ctx',
    );
    expect(r).toMatchObject({ amountCollected: 14400, amountRemaining: 0, paymentStatus: PaymentStatus.PAID });
  });

  it('checks the udhar limit after the credit, not before', async () => {
    const paidOnCredit = partialOrder({ amountCollected: 18000, amountRemaining: 0 });
    await expect(
      build(paidOnCredit, { balance: 18000, limit: 15000 }).service.completePartial(
        'agency-1',
        'order-1',
        admin,
        dto,
      ),
    ).resolves.toMatchObject({ status: OrderStatus.COMPLETED });
    await expect(
      build(paidOnCredit, { balance: 30000, limit: 15000 }).service.completePartial(
        'agency-1',
        'order-1',
        admin,
        dto,
      ),
    ).rejects.toMatchObject({ response: { code: 'UDHAR_LIMIT_EXCEEDED_BLOCKS_COMPLETION' } });
  });

  it('returns the rest to the warehouse on request, but never more than is on the truck', async () => {
    const { service, warehousesService, usersService } = build(partialOrder(), { truck: 1 });
    await service.completePartial('agency-1', 'order-1', admin, { ...dto, returnToWarehouse: true });

    expect(warehousesService.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({ warehouseId: 'wh-1', changes: { filled: { '19': 1 } } }),
    );
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'agent-1',
      { filledInventory: { '19': 0 } },
      'ctx',
    );
  });

  it('drops a size that was not delivered at all', async () => {
    const r: any = await build(
      partialOrder({
        originQuantity: { '19': 2, '5': 3 },
        quantity: { '19': 0, '5': 3 },
        unitPrices: { '19': 1800, '5': 480 },
        totalAmount: 5040,
        amountCollected: 0,
      }),
    ).service.completePartial('agency-1', 'order-1', admin, dto);
    expect(r).toMatchObject({ originQuantity: { '19': 2 }, totalAmount: 3600 });
  });

  it('prices an old order without unitPrices only when it has a single size', async () => {
    const r: any = await build(partialOrder({ unitPrices: {} })).service.completePartial(
      'agency-1',
      'order-1',
      admin,
      dto,
    );
    expect(r.totalAmount).toBe(14400);
    await expect(
      build(
        partialOrder({ unitPrices: {}, originQuantity: { '19': 2, '5': 3 }, quantity: { '19': 0, '5': 3 } }),
      ).service.completePartial('agency-1', 'order-1', admin, dto),
    ).rejects.toMatchObject({ response: { code: 'ORDER_HAS_NO_UNIT_PRICES' } });
  });

  it('refuses orders in any other state, from another agency, or with nothing delivered', async () => {
    const run = (o: any, agency = 'agency-1') =>
      build(o).service.completePartial(agency, 'order-1', admin, dto);
    await expect(run(partialOrder({ status: OrderStatus.IN_TRANSIT }))).rejects.toMatchObject({
      response: { code: 'ORDER_NOT_PARTLY_DELIVERED' },
    });
    await expect(run(partialOrder({ quantity: { '19': 10 } }))).rejects.toMatchObject({
      response: { code: 'NOTHING_DELIVERED' },
    });
    await expect(run(partialOrder(), 'agency-2')).rejects.toMatchObject({
      response: { code: 'ORDER_NOT_IN_AGENCY' },
    });
  });

  it('queues a manager request when approval is required, changing nothing yet', async () => {
    const { service, usersService, ordersRepo } = build(partialOrder(), { approval: true });
    const r = await service.completePartial('agency-1', 'order-1', manager, dto);
    expect(r).toEqual({ pending: true, pendingActionId: 'pma-1' });
    expect(usersService.enqueueManagerAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: {
          orderId: 'order-1',
          completePartial: { reason: dto.reason, note: null, returnToWarehouse: false },
        },
      }),
    );
    expect(ordersRepo.update).not.toHaveBeenCalled();
  });
});

describe('OrdersService.verifyAdmin — money left on the order', () => {
  // 2 at 1,800, of which 1,600 was paid at the door.
  const delivered = (overrides: Record<string, any> = {}) =>
    partialOrder({
      status: OrderStatus.DELIVERED,
      originQuantity: { '19': 2 },
      quantity: { '19': 0 },
      totalAmount: 3600,
      amountCollected: 1600,
      amountRemaining: 2000,
      ...overrides,
    });
  const close = (built: ReturnType<typeof build>, settlement?: any, actor = admin) =>
    built.service.verifyAdmin('agency-1', 'order-1', actor.userId, actor, false, settlement);

  it('moves all of it to udhar when nothing is settled, and tells the customer', async () => {
    const built = build(delivered());
    const r: any = await close(built);
    expect(r).toMatchObject({
      status: OrderStatus.COMPLETED,
      amountCollected: 3600,
      amountRemaining: 0,
      paymentStatus: PaymentStatus.PAID,
    });
    expect(built.ledgerService.chargeOrderToCredit).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: 'consumer-1', amount: 2000, orderId: 'order-1' }),
      'ctx',
    );
    expect(built.ordersRepo.addPayment).toHaveBeenCalledTimes(1);
    expect(built.notificationsService.create).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('₹2,000 was added to your udhar') }),
    );
  });

  it('records what was paid now, as cash no agent holds, and moves only the rest', async () => {
    const built = build(delivered());
    await close(built, { amount: 1500, method: PaymentMethod.CASH });
    expect(built.ordersRepo.addPayment).toHaveBeenNthCalledWith(
      1,
      'order-1',
      expect.objectContaining({ amount: 1500, method: 'cash', collectedBy: 'admin-1', handover: 'office' }),
      'ctx',
    );
    expect(built.ledgerService.chargeOrderToCredit).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 500 }),
      'ctx',
    );
  });

  it('touches no udhar when the rest is paid in full or nothing was left', async () => {
    const paidNow = build(delivered());
    await expect(close(paidNow, { amount: 2000, method: PaymentMethod.UPI })).resolves.toMatchObject({
      paymentStatus: PaymentStatus.PAID,
    });
    expect(paidNow.ledgerService.chargeOrderToCredit).not.toHaveBeenCalled();

    const paidBefore = build(delivered({ amountCollected: 3600, amountRemaining: 0 }));
    await close(paidBefore);
    expect(paidBefore.ordersRepo.addPayment).not.toHaveBeenCalled();
    expect(paidBefore.ledgerService.chargeOrderToCredit).not.toHaveBeenCalled();
  });

  it('refuses more than what is left', async () => {
    const built = build(delivered());
    await expect(close(built, { amount: 2001, method: PaymentMethod.CASH })).rejects.toMatchObject({
      response: { code: 'SETTLEMENT_EXCEEDS_DUE' },
    });
    expect(built.ordersRepo.update).not.toHaveBeenCalled();
  });

  it('refuses when the rest would take the customer over their limit, unless enough is paid', async () => {
    const opts = { balance: 9000, limit: 10000 };
    await expect(close(build(delivered(), opts))).rejects.toMatchObject({
      response: { code: 'UDHAR_LIMIT_EXCEEDED_BLOCKS_COMPLETION' },
    });
    await expect(
      close(build(delivered(), opts), { amount: 1000, method: PaymentMethod.CASH }),
    ).resolves.toMatchObject({ status: OrderStatus.COMPLETED });
  });

  it('leaves the rest unpaid on the order when the agency has no udhar', async () => {
    const built = build(delivered(), { noUdhar: true });
    await expect(close(built, { amount: 500, method: PaymentMethod.CASH })).resolves.toMatchObject({
      amountCollected: 2100,
      amountRemaining: 1500,
      paymentStatus: PaymentStatus.PARTIAL_PAID,
    });
    expect(built.ledgerService.chargeOrderToCredit).not.toHaveBeenCalled();
  });

  it('charges once when two people close the order at the same moment', async () => {
    const built = build(delivered());
    built.ordersRepo.findById
      .mockResolvedValueOnce(delivered())
      .mockResolvedValueOnce(delivered({ status: OrderStatus.COMPLETED }));
    await expect(close(built)).rejects.toMatchObject({ response: { code: 'ORDER_ALREADY_CLOSED' } });
    expect(built.ledgerService.chargeOrderToCredit).not.toHaveBeenCalled();
  });

  it("keeps the payment in a manager's request, and shows it to the owner", async () => {
    const built = build(delivered(), { approval: true });
    const settlement = { amount: 1500, method: PaymentMethod.CASH };
    await close(built, settlement, manager);
    expect(built.usersService.enqueueManagerAction).toHaveBeenCalledWith(
      expect.objectContaining({
        summary: expect.stringContaining('₹1,500 received by cash'),
        payload: expect.objectContaining({ settlement }),
      }),
    );
    expect(built.ledgerService.chargeOrderToCredit).not.toHaveBeenCalled();
  });
});

describe('OrdersService.cancel — part-delivered orders', () => {
  it('refuses to cancel once cylinders were handed over', async () => {
    const { service, ordersRepo } = build(partialOrder());
    await expect(service.cancel('agency-1', 'order-1', 'admin-1')).rejects.toMatchObject({
      response: { code: 'ORDER_PARTLY_DELIVERED' },
    });
    expect(ordersRepo.update).not.toHaveBeenCalled();
  });

  it('still cancels a partial visit where nothing was delivered', async () => {
    const { service, orderEvents } = build(partialOrder({ quantity: { '19': 10 } }), { truck: 10 });
    await expect(
      service.cancel('agency-1', 'order-1', 'admin-1', undefined, false, 'Wrong order'),
    ).resolves.toMatchObject({ status: OrderStatus.CANCELLED });
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: OrderEventType.CANCELLED, note: 'Wrong order' }),
      undefined,
    );
  });
});
