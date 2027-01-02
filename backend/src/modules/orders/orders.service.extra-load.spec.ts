import { OrdersService } from './orders.service';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { Role } from '../../common/enums/role.enum';
import { OrderEventType } from './schemas/order-event.schema';

const admin: any = { userId: 'admin-1', role: Role.ADMIN, agencyId: 'agency-1' };
const manager: any = { userId: 'manager-1', role: Role.MANAGER, agencyId: 'agency-1' };
const refused = (code: string) => ({ response: { code } });

function build(
  opts: {
    mode?: 'off' | 'approval' | 'allowed';
    extraLoad?: any;
    status?: OrderStatus;
    truck?: number;
    loaded?: Record<string, number>[];
    approval?: boolean;
    loadSpare?: boolean;
  } = {},
) {
  const order: any = {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: 'agent-1',
    sourceWarehouse: 'wh-1',
    status: opts.status ?? OrderStatus.ASSIGNED,
    originQuantity: { '19': 10 },
    quantity: { '19': 10 },
    extraLoad: opts.extraLoad ?? null,
    deliveryOtp: '1234',
  };
  const ordersRepo = {
    findById: jest.fn(async () => order),
    update: jest.fn(async (_id: string, patch: any) => ({ ...order, ...patch })),
    listLoadedQuantities: jest.fn(async () => opts.loaded ?? []),
  };
  const orderEvents = { create: jest.fn(async () => ({})) };
  const agenciesService = {
    findByIdOrThrow: jest.fn(async () => ({
      config: { cylinderTypes: ['14.2', '19'], extraLoadMode: opts.mode, agentsCanLoadSpare: opts.loadSpare },
    })),
  };
  const usersService = {
    assertManagerAllowed: jest.fn(async () => {}),
    managerActionRequiresApproval: jest.fn(async () => opts.approval ?? false),
    enqueueManagerAction: jest.fn(async () => ({ _id: 'pma-1' })),
    recordManagerAudit: jest.fn(async () => {}),
    listByAgency: jest.fn(async () => [{ _id: 'admin-1' }]),
    findByIdOrThrow: jest.fn(async (id: string) => ({
      _id: id,
      name: 'Ravi',
      filledInventory: { '19': opts.truck ?? 0 },
    })),
    setInventory: jest.fn(async () => {}),
  };
  const warehousesService = { recordMovement: jest.fn(async () => {}) };
  const notificationsService = { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) };
  const service = new OrdersService(
    ordersRepo as any,
    {} as any,
    orderEvents as any,
    agenciesService as any,
    usersService as any,
    warehousesService as any,
    {} as any,
    notificationsService as any,
    {} as any,
    {} as any,
    { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) } as any,
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  return { service, ordersRepo, orderEvents, usersService, warehousesService, notificationsService };
}

const pending = { status: 'pending', quantity: { '19': 5 }, note: null, decidedBy: null };
const approved = { ...pending, status: 'approved', decidedBy: 'admin-1' };

describe('OrdersService.markPickedUp with extra cylinders', () => {
  it('loads exactly the order when no extra is asked, whatever the setting', async () => {
    const { service, usersService, warehousesService } = build();
    await service.markPickedUp('agency-1', 'order-1', 'agent-1');
    expect(warehousesService.recordMovement).toHaveBeenCalledTimes(1);
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'agent-1',
      { filledInventory: { '19': 10 } },
      'ctx',
    );
  });

  it('refuses extra when the agency setting is off or missing', async () => {
    for (const mode of ['off', undefined] as const) {
      const { service, warehousesService } = build({ mode });
      await expect(service.markPickedUp('agency-1', 'order-1', 'agent-1', { '19': 1 })).rejects.toMatchObject(
        refused('EXTRA_LOAD_NOT_ALLOWED'),
      );
      expect(warehousesService.recordMovement).not.toHaveBeenCalled();
    }
  });

  it('moves extra to the truck without touching the order quantity or bill', async () => {
    const { service, ordersRepo, usersService, warehousesService } = build({ mode: 'allowed', truck: 1 });
    await service.markPickedUp('agency-1', 'order-1', 'agent-1', { '19': 3, '14.2': 0 });
    expect(warehousesService.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({ changes: { filled: { '19': -3 } } }),
    );
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'agent-1',
      { filledInventory: { '19': 14 } },
      'ctx',
    );
    const patch = ordersRepo.update.mock.calls[0][1];
    expect(Object.keys(patch).sort()).toEqual(['extraLoad', 'status']);
    expect(patch.extraLoad).toMatchObject({ status: 'loaded', quantity: { '19': 3 } });
  });

  it('in approval mode loads only up to what was approved', async () => {
    const ok = build({ mode: 'approval', extraLoad: approved });
    await expect(
      ok.service.markPickedUp('agency-1', 'order-1', 'agent-1', { '19': 5 }),
    ).resolves.toMatchObject({ status: OrderStatus.PICKED_UP });

    for (const [extraLoad, qty] of [
      [approved, 6],
      [pending, 1],
      [null, 1],
    ] as const) {
      const { service } = build({ mode: 'approval', extraLoad });
      await expect(
        service.markPickedUp('agency-1', 'order-1', 'agent-1', { '19': qty }),
      ).rejects.toMatchObject(refused('EXTRA_LOAD_NEEDS_APPROVAL'));
    }
  });

  it('refuses negative, fractional and unknown sizes', async () => {
    const bad: Record<string, number>[] = [{ '19': -2 }, { '19': 1.5 }, { '47.5': 1 }, { '19': '2' as any }];
    for (const extra of bad) {
      const { service } = build({ mode: 'allowed' });
      await expect(service.markPickedUp('agency-1', 'order-1', 'agent-1', extra)).rejects.toMatchObject(
        refused('INVALID_CYLINDER_QUANTITY'),
      );
    }
  });
});

describe('OrdersService.requestExtraLoad / decideExtraLoad', () => {
  it('stores the request, tells the admins, and moves no stock', async () => {
    const { service, warehousesService, notificationsService } = build({ mode: 'approval' });
    const r: any = await service.requestExtraLoad(
      'agency-1',
      'order-1',
      'agent-1',
      { '19': 5 },
      'Market day',
    );
    expect(r.extraLoad).toMatchObject({ status: 'pending', quantity: { '19': 5 }, note: 'Market day' });
    expect(r.deliveryOtp).toBeUndefined();
    expect(notificationsService.createMany).toHaveBeenCalled();
    expect(warehousesService.recordMovement).not.toHaveBeenCalled();
  });

  it('refuses a request from another agent, or when the setting is off', async () => {
    await expect(
      build({ mode: 'approval' }).service.requestExtraLoad('agency-1', 'order-1', 'agent-2', { '19': 5 }),
    ).rejects.toMatchObject(refused('NOT_ASSIGNED_TO_YOU'));
    await expect(
      build({ mode: 'off' }).service.requestExtraLoad('agency-1', 'order-1', 'agent-1', { '19': 5 }),
    ).rejects.toMatchObject(refused('EXTRA_LOAD_NOT_ALLOWED'));
  });

  it('approves fewer than asked, never more', async () => {
    const { service, orderEvents } = build({ mode: 'approval', extraLoad: pending });
    await expect(
      service.decideExtraLoad('agency-1', 'order-1', admin, { approve: true, quantity: { '19': 3 } }),
    ).resolves.toMatchObject({ extraLoad: { status: 'approved', quantity: { '19': 3 } } });
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: OrderEventType.EXTRA_LOAD_APPROVED }),
      'ctx',
    );
    await expect(
      service.decideExtraLoad('agency-1', 'order-1', admin, { approve: true, quantity: { '19': 6 } }),
    ).rejects.toMatchObject(refused('INVALID_CYLINDER_QUANTITY'));
  });

  it('refuses to decide a request that is closed or already loaded', async () => {
    for (const opts of [
      { extraLoad: approved },
      { extraLoad: null },
      { extraLoad: pending, status: OrderStatus.PICKED_UP },
    ]) {
      await expect(
        build(opts).service.decideExtraLoad('agency-1', 'order-1', admin, { approve: false }),
      ).rejects.toMatchObject(refused('EXTRA_LOAD_REQUEST_CLOSED'));
    }
  });

  it('counts only the first of two answers at the same moment', async () => {
    const { service, ordersRepo, notificationsService } = build({ extraLoad: pending });
    const order = await ordersRepo.findById();
    ordersRepo.findById.mockResolvedValueOnce(order).mockResolvedValueOnce({ ...order, extraLoad: approved });
    await expect(
      service.decideExtraLoad('agency-1', 'order-1', admin, { approve: false }),
    ).rejects.toMatchObject(refused('EXTRA_LOAD_REQUEST_CLOSED'));
    expect(ordersRepo.update).not.toHaveBeenCalled();
    expect(notificationsService.create).not.toHaveBeenCalled();
  });

  it('queues a manager decision that needs admin approval', async () => {
    const { service, usersService, ordersRepo } = build({ extraLoad: pending, approval: true });
    await expect(service.decideExtraLoad('agency-1', 'order-1', manager, { approve: true })).resolves.toEqual(
      { pending: true, pendingActionId: 'pma-1' },
    );
    expect(usersService.enqueueManagerAction).toHaveBeenCalledWith(
      expect.objectContaining({ payload: { orderId: 'order-1', approve: true, quantity: { '19': 5 } } }),
    );
    expect(ordersRepo.update).not.toHaveBeenCalled();
  });
});

describe('OrdersService.loadSpare', () => {
  it('moves filled cylinders from the warehouse to the truck', async () => {
    const { service, usersService, warehousesService } = build({ truck: 2, loadSpare: true });
    await service.loadSpare('agency-1', 'agent-1', 'wh-1', { '19': 5, '14.2': 0 });
    expect(warehousesService.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        type: FactoryMovementType.AGENT_SPARE_LOAD,
        changes: { filled: { '19': -5 } },
        relatedAgent: 'agent-1',
      }),
    );
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'agent-1',
      { filledInventory: { '19': 7 } },
      'ctx',
    );
  });

  it('needs the owner to allow it, and at least one cylinder', async () => {
    const off = build({ truck: 2 });
    await expect(off.service.loadSpare('agency-1', 'agent-1', 'wh-1', { '19': 1 })).rejects.toMatchObject(
      refused('SPARE_LOAD_NOT_ALLOWED'),
    );
    const on = build({ loadSpare: true });
    await expect(on.service.loadSpare('agency-1', 'agent-1', 'wh-1', { '19': 0 })).rejects.toMatchObject(
      refused('INVALID_CYLINDER_QUANTITY'),
    );
    expect(off.warehousesService.recordMovement).not.toHaveBeenCalled();
    expect(on.warehousesService.recordMovement).not.toHaveBeenCalled();
  });
});

describe('OrdersService.returnFilledToWarehouse', () => {
  it('returns spare stock but not what loaded orders still need', async () => {
    const { service, usersService, warehousesService } = build({
      truck: 13,
      loaded: [{ '19': 6 }, { '19': 4 }],
    });
    await service.returnFilledToWarehouse('agency-1', 'agent-1', 'wh-1', { '19': 3 });
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'agent-1',
      { filledInventory: { '19': 10 } },
      'ctx',
    );
    expect(warehousesService.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        type: FactoryMovementType.AGENT_FILLED_RETURN,
        changes: { filled: { '19': 3 } },
      }),
    );
    await expect(
      service.returnFilledToWarehouse('agency-1', 'agent-1', 'wh-1', { '19': 4 }),
    ).rejects.toMatchObject(refused('INSUFFICIENT_TRUCK_INVENTORY'));
  });
});

describe('OrdersService: an order started from cylinders on the truck', () => {
  const pickup = (built: ReturnType<typeof build>, fromGodown?: Record<string, number>) =>
    built.service.markPickedUp('agency-1', 'order-1', 'agent-1', undefined, fromGodown);
  const more = (built: ReturnType<typeof build>, qty: number) =>
    built.service.loadMore('agency-1', 'order-1', 'agent-1', { '19': qty });
  const truckAfter = (qty: number) => ['agent-1', { filledInventory: { '19': qty } }, 'ctx'];

  it('takes only the missing cylinders from the godown', async () => {
    const built = build({ truck: 4 });
    await expect(pickup(built, { '19': 6 })).resolves.toMatchObject({ status: OrderStatus.PICKED_UP });
    expect(built.warehousesService.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({ changes: { filled: { '19': -6 } } }),
    );
    expect(built.usersService.setInventory).toHaveBeenCalledWith(...truckAfter(10));
  });

  it('can start with nothing from the godown, even short, but not with an empty truck', async () => {
    const built = build({ truck: 4 });
    await expect(pickup(built, {})).resolves.toMatchObject({ status: OrderStatus.PICKED_UP });
    expect(built.warehousesService.recordMovement).not.toHaveBeenCalled();
    // The 4 on the truck are for another loaded order.
    await expect(pickup(build({ truck: 4, loaded: [{ '19': 4 }] }), {})).rejects.toMatchObject(
      refused('NOTHING_TO_DELIVER'),
    );
    await expect(pickup(build(), { '19': 11 })).rejects.toMatchObject(refused('LOAD_EXCEEDS_ORDER'));
  });

  it('loads the rest later, never more than the order is short of', async () => {
    const opts = { status: OrderStatus.PARTIAL_DELIVERY, truck: 7, loaded: [{ '19': 3 }] };
    const built = build(opts);
    await more(built, 6);
    expect(built.usersService.setInventory).toHaveBeenCalledWith(...truckAfter(13));
    expect(built.orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: OrderEventType.LOADED_MORE }),
      'ctx',
    );
    await expect(more(build(opts), 7)).rejects.toMatchObject(refused('LOAD_EXCEEDS_ORDER'));
    await expect(more(build({ ...opts, status: OrderStatus.ASSIGNED }), 1)).rejects.toMatchObject(
      refused('ORDER_NOT_DELIVERABLE'),
    );
  });

  it('gives back only what was on the truck for it when it is cancelled', async () => {
    const built = build({ status: OrderStatus.PICKED_UP, truck: 7, loaded: [{ '19': 3 }] });
    await built.service.cancel('agency-1', 'order-1', 'admin-1');
    expect(built.warehousesService.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({ type: FactoryMovementType.ORDER_RETURN, changes: { filled: { '19': 4 } } }),
    );
    expect(built.usersService.setInventory).toHaveBeenCalledWith(...truckAfter(3));
  });
});
