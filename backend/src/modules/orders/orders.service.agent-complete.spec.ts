import { OrdersService } from './orders.service';
import { OrderStatus, PaymentMethod } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { OrderEventType } from './schemas/order-event.schema';
import { ClosedShortReason } from './dto/complete-partial.dto';

const refused = (code: string) => ({ response: { code } });
const reason = ClosedShortReason.CUSTOMER_DOES_NOT_NEED;
const admin: any = { userId: 'o1', role: Role.ADMIN, agencyId: 'ag1' };

// 5 at 1,000 each, all delivered and 3,000 paid.
const deliveredOrder = {
  _id: 'order-1',
  agency: 'ag1',
  consumer: 'c1',
  deliveryAgent: 'a1',
  sourceWarehouse: 'w1',
  status: OrderStatus.DELIVERED,
  originQuantity: { '19': 5 },
  quantity: { '19': 0 },
  unitPrices: { '19': 1000 },
  totalAmount: 5000,
  amountCollected: 3000,
  amountRemaining: 2000,
  pendingRepaymentAmount: 0,
  completionRequest: null as any,
};
// 4 of the 5.
const partOrder = { ...deliveredOrder, status: OrderStatus.PARTIAL_DELIVERY, quantity: { '19': 1 } };

function build(mode: string | undefined, start: any = deliveredOrder, limit = 50000) {
  let order = { ...start };
  let balance = 0;
  const repo = {
    findById: jest.fn(async () => order),
    update: jest.fn(async (_id: string, patch: any) => (order = { ...order, ...patch })),
    addPayment: jest.fn(async (_id: string, _payment: any, _ctx: any) => undefined),
    listLoadedQuantities: jest.fn(async () => []),
  };
  const events = { create: jest.fn(async (_event: any, _ctx?: any) => ({})) };
  const users = {
    assertManagerAllowed: jest.fn(async (user: any) => {
      if (user.role !== Role.ADMIN) throw new Error('not allowed');
    }),
    managerActionRequiresApproval: jest.fn(async () => false),
    findByIdOrThrow: jest.fn(async (id: string) => ({
      _id: id,
      name: 'Ravi',
      filledInventory: { '19': 1 },
      udharBalanceCache: balance,
      udharLimit: limit,
    })),
    listAdmins: jest.fn(async () => []),
    listByRole: jest.fn(async () => []),
    findAdmins: jest.fn(async () => []),
    setInventory: jest.fn(async () => undefined),
  };
  const warehouses = { recordMovement: jest.fn(async () => undefined) };
  const ledger = {
    recordRepayment: jest.fn(async () => undefined),
    chargeOrderToCredit: jest.fn(async (p: any) => {
      balance += p.amount;
    }),
  };
  const service = new OrdersService(
    repo as any,
    {} as any,
    events as any,
    {
      findByIdOrThrow: jest.fn(async () => ({ config: { agentCompleteMode: mode } })),
      isSwitchedOff: jest.fn(async () => false),
    } as any,
    users as any,
    warehouses as any,
    ledger as any,
    { create: jest.fn(async () => ({})), createMany: jest.fn(async () => undefined) } as any,
    {} as any,
    {} as any,
    { runInTransaction: (work: any) => work('ctx') } as any,
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  jest.spyOn(service as any, 'notifyAdmins').mockResolvedValue(undefined);
  const complete = (dto: any = {}, agentId = 'a1', agencyId = 'ag1') =>
    service.completeByAgent(agencyId, 'order-1', agentId, dto) as Promise<any>;
  const eventTypes = () => events.create.mock.calls.map(([event]) => event.type);
  return { service, complete, repo, users, warehouses, ledger, eventTypes, current: () => order };
}

describe('OrdersService.completeByAgent', () => {
  it('is off unless the agency turns it on', async () => {
    for (const mode of [undefined, 'off']) {
      const { complete, repo } = build(mode);
      await expect(complete()).rejects.toMatchObject(refused('AGENT_COMPLETE_NOT_ALLOWED'));
      expect(repo.update).not.toHaveBeenCalled();
    }
  });

  it('closes a delivered order; cash stays with the agent, the rest goes to udhar', async () => {
    const { complete, repo, ledger, eventTypes } = build('allowed');
    const closed = await complete({ settlements: [{ amount: 500, method: PaymentMethod.CASH }] });
    expect(closed).toMatchObject({
      status: OrderStatus.COMPLETED,
      amountRemaining: 0,
      amountCollected: 5000,
    });
    expect(
      repo.addPayment.mock.calls.map(([, p]) => [p.method, p.amount, p.collectedBy, p.handover]),
    ).toEqual([
      ['cash', 500, 'a1', null],
      ['credit', 1500, 'a1', null],
    ]);
    expect(ledger.chargeOrderToCredit).toHaveBeenCalledTimes(1);
    expect(eventTypes()).toContain(OrderEventType.COMPLETED_BY_AGENT);
    expect(eventTypes()).not.toContain(OrderEventType.ADMIN_VERIFIED);
  });

  it('closes a part-delivered order, bills what was given, and leaves the rest on the truck', async () => {
    const { complete, users, warehouses } = build('allowed', partOrder);
    await expect(complete()).rejects.toMatchObject(refused('CLOSE_REASON_REQUIRED'));
    // Even if a client sends it, the agent has no say in the godown's stock here.
    const closed = await complete({ reason, returnToWarehouse: true });
    expect(closed).toMatchObject({
      status: OrderStatus.COMPLETED,
      totalAmount: 4000,
      originQuantity: { '19': 4 },
      closedShort: { undeliveredQuantity: { '19': 1 }, closedBy: 'a1' },
    });
    expect(users.setInventory).not.toHaveBeenCalled();
    expect(warehouses.recordMovement).not.toHaveBeenCalled();
  });

  it('refuses another agent, another agency, too much money and an order not delivered yet', async () => {
    await expect(build('allowed').complete({}, 'a2')).rejects.toMatchObject(refused('NOT_ASSIGNED_TO_YOU'));
    await expect(build('allowed').complete({}, 'a1', 'ag2')).rejects.toMatchObject(
      refused('ORDER_NOT_IN_AGENCY'),
    );
    await expect(
      build('allowed', { ...deliveredOrder, status: OrderStatus.IN_TRANSIT }).complete(),
    ).rejects.toMatchObject(refused('ORDER_NOT_YET_DELIVERED'));
    const settlements = [{ amount: 2001, method: PaymentMethod.CASH }];
    for (const mode of ['allowed', 'approval']) {
      await expect(build(mode).complete({ settlements })).rejects.toMatchObject(
        refused('SETTLEMENT_EXCEEDS_DUE'),
      );
    }
  });

  it('stops at the udhar limit without telling the agent the balance', async () => {
    const { complete } = build('allowed', deliveredOrder, 1000);
    const error: any = await complete().catch((e) => e);
    expect(error).toMatchObject(refused('UDHAR_LIMIT_BLOCKS_AGENT'));
    expect(JSON.stringify(error.response)).not.toMatch(/\d{3}/);
  });

  it('with approval: records the money now, asks once, and closes only when the office does', async () => {
    const { service, complete, repo, ledger, current } = build('approval', partOrder);
    const settlements = [{ amount: 400, method: PaymentMethod.CASH }];
    await complete({ reason, settlements });
    expect(current()).toMatchObject({
      status: OrderStatus.PARTIAL_DELIVERY,
      completionRequest: { status: 'pending', reason },
      restNotNeeded: true,
      amountCollected: 3400,
      amountRemaining: 1600,
    });
    expect(ledger.chargeOrderToCredit).not.toHaveBeenCalled();
    await expect(complete({ reason, settlements })).rejects.toMatchObject(
      refused('COMPLETION_ALREADY_ASKED'),
    );
    expect(repo.addPayment).toHaveBeenCalledTimes(1);

    await service.completePartial('ag1', 'order-1', admin, { reason });
    expect(current()).toMatchObject({
      status: OrderStatus.COMPLETED,
      completionRequest: null,
      totalAmount: 4000,
      amountRemaining: 0,
    });
    expect(ledger.chargeOrderToCredit).toHaveBeenCalledWith(expect.objectContaining({ amount: 600 }), 'ctx');
  });

  it('a rejected request lets the agent go on, or ask again', async () => {
    const { service, complete, current } = build('approval', partOrder);
    await expect(service.rejectCompletion('ag1', 'order-1', admin)).rejects.toMatchObject(
      refused('COMPLETION_REQUEST_CLOSED'),
    );
    await complete({ reason });
    await service.rejectCompletion('ag1', 'order-1', admin);
    expect(current()).toMatchObject({ completionRequest: { status: 'rejected' }, restNotNeeded: false });
    await complete({ reason });
    expect(current().completionRequest.status).toBe('pending');
  });
});
