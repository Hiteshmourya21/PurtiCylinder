import { OrdersService } from './orders.service';
import { OrderStatus, PaymentStatus } from '../../common/enums/order-status.enum';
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
  opts: { balance?: number; limit?: number; truck?: number; approval?: boolean } = {},
) {
  let balance = opts.balance ?? 0;
  const ordersRepo = {
    findById: jest.fn(async () => order),
    update: jest.fn(async (_id: string, patch: any) => ({ ...order, ...patch })),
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
  };
  const notificationsService = { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) };
  const unitOfWork = { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) };
  const service = new OrdersService(
    ordersRepo as any,
    {} as any,
    orderEvents as any,
    {} as any,
    usersService as any,
    warehousesService as any,
    ledgerService as any,
    notificationsService as any,
    {} as any,
    {} as any,
    unitOfWork as any,
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  return { service, ordersRepo, orderEvents, usersService, warehousesService, ledgerService };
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

  it('leaves what is still owed as unpaid or part paid', async () => {
    const a: any = await build(partialOrder({ amountCollected: 0 })).service.completePartial(
      'agency-1',
      'order-1',
      admin,
      dto,
    );
    expect(a).toMatchObject({ amountRemaining: 14400, paymentStatus: PaymentStatus.UNPAID });
    const b: any = await build(partialOrder({ amountCollected: 10000 })).service.completePartial(
      'agency-1',
      'order-1',
      admin,
      dto,
    );
    expect(b).toMatchObject({ amountRemaining: 4400, paymentStatus: PaymentStatus.PARTIAL_PAID });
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
