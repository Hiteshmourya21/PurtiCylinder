import { OrderStatus } from '../../common/enums/order-status.enum';
import { OrdersService } from './orders.service';

const refused = (code: string) => ({ response: { code } });
const extraLoad = (status: string, qty: number) => ({
  status,
  quantity: { '19': qty },
  note: null,
  decidedBy: 'o1',
});

function build(opts: { mode?: string; truck?: number; loaded?: any[]; orders?: Record<string, any> } = {}) {
  const orders: Record<string, any> = {};
  for (const id of ['A', 'B']) {
    orders[id] = {
      _id: id,
      agency: 'ag1',
      deliveryAgent: 'a1',
      sourceWarehouse: 'w1',
      status: OrderStatus.ASSIGNED,
      quantity: { '19': 5 },
      extraLoad: null,
      ...opts.orders?.[id],
    };
  }
  const repo = {
    findById: jest.fn(async (id: string) => orders[id] ?? null),
    update: jest.fn(async (id: string, patch: any) => ({ ...orders[id], ...patch })),
    listLoadedOrders: jest.fn(async () => opts.loaded ?? []),
  };
  const users = {
    findByIdOrThrow: jest.fn(async () => ({ _id: 'a1', filledInventory: { '19': opts.truck ?? 0 } })),
    setInventory: jest.fn(async () => undefined),
  };
  const warehouses = { recordMovement: jest.fn(async (_params: any) => undefined) };
  const service = new OrdersService(
    repo as any,
    {} as any,
    { create: jest.fn(async () => ({})) } as any,
    {
      findByIdOrThrow: jest.fn(async () => ({
        config: { cylinderTypes: ['19'], extraLoadMode: opts.mode ?? 'off' },
      })),
    } as any,
    users as any,
    warehouses as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    { runInTransaction: (work: any) => work('ctx') } as any,
    {} as any,
  );
  const load = (qty: number, orderIds = ['A', 'B'], agentId = 'a1', agencyId = 'ag1') =>
    service.loadTruck(agencyId, agentId, { orderIds, warehouseId: 'w1', quantity: { '19': qty } });
  const left = () => warehouses.recordMovement.mock.calls.map(([params]) => params.changes.filled['19']);
  return { load, left, repo, users, warehouses };
}

describe('OrdersService.loadTruck', () => {
  it('loads every chosen order in one go, less what is spare on the truck', async () => {
    const { load, left, repo, users } = build({ truck: 3 });
    await load(7);
    expect(left()).toEqual([-7]);
    expect(users.setInventory).toHaveBeenCalledWith('a1', { filledInventory: { '19': 10 } }, 'ctx');
    expect(repo.update.mock.calls.map(([id, patch]) => [id, patch.status])).toEqual([
      ['A', OrderStatus.PICKED_UP],
      ['B', OrderStatus.PICKED_UP],
    ]);
  });

  it('takes fewer than needed, but not nothing', async () => {
    const short = build();
    await short.load(4);
    expect(short.repo.update).toHaveBeenCalledTimes(2);
    const none = build();
    await expect(none.load(0)).rejects.toMatchObject(refused('NOTHING_TO_DELIVER'));
    // The 5 on the truck are for a loaded order.
    const held = build({ truck: 5, loaded: [{ quantity: { '19': 5 }, sourceWarehouse: 'w1' }] });
    await expect(held.load(0)).rejects.toMatchObject(refused('NOTHING_TO_DELIVER'));
    expect(held.users.setInventory).not.toHaveBeenCalled();
  });

  it('tops up only what loaded orders of this godown are short of', async () => {
    const loaded = [
      { quantity: { '19': 6 }, sourceWarehouse: 'w1' },
      { quantity: { '19': 2 }, sourceWarehouse: 'w2' },
    ];
    // 2 of the 4 on the truck are for the other godown's order, so 4 are missing here.
    const ok = build({ truck: 4, loaded });
    await ok.load(4, []);
    expect(ok.left()).toEqual([-4]);
    await expect(build({ truck: 4, loaded }).load(5, [])).rejects.toMatchObject(
      refused('EXTRA_LOAD_NOT_ALLOWED'),
    );
    await expect(build().load(0, [])).rejects.toMatchObject(refused('INVALID_CYLINDER_QUANTITY'));
  });

  it('follows the extra cylinders setting', async () => {
    await expect(build().load(11)).rejects.toMatchObject(refused('EXTRA_LOAD_NOT_ALLOWED'));
    const free = build({ mode: 'allowed' });
    await free.load(12);
    expect(free.left()).toEqual([-10, -2]);
    const orders = { B: { extraLoad: extraLoad('approved', 2) } };
    const approved = build({ mode: 'approval', orders });
    await approved.load(12);
    expect(approved.repo.update).toHaveBeenCalledWith(
      'B',
      expect.objectContaining({
        extraLoad: expect.objectContaining({ status: 'loaded', quantity: { '19': 2 } }),
      }),
      'ctx',
    );
    await expect(build({ mode: 'approval', orders }).load(13)).rejects.toMatchObject(
      refused('EXTRA_LOAD_NEEDS_APPROVAL'),
    );
  });

  it('loads nothing when one order changed, is elsewhere, or is not the agent’s', async () => {
    const cases = [
      { over: { status: OrderStatus.CANCELLED }, code: 'ORDERS_CHANGED' },
      { over: { deliveryAgent: 'a2' }, code: 'ORDERS_CHANGED' },
      { over: { sourceWarehouse: 'w2' }, code: 'ONE_GODOWN_AT_A_TIME' },
      { over: { agency: 'ag2' }, code: 'ORDER_NOT_IN_AGENCY' },
    ];
    for (const { over, code } of cases) {
      const { load, users, warehouses } = build({ orders: { B: over } });
      await expect(load(10)).rejects.toMatchObject(refused(code));
      expect(warehouses.recordMovement).not.toHaveBeenCalled();
      expect(users.setInventory).not.toHaveBeenCalled();
    }
  });
});
