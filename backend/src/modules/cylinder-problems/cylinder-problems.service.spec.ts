import { FactoryMovementType, LedgerEntryType } from '../../common/enums/ledger.enum';
import { Role } from '../../common/enums/role.enum';
import { CylinderProblemsService } from './cylinder-problems.service';
import {
  CylinderProblemKind,
  CylinderProblemStatus,
  CylinderProblemWish,
} from './schemas/cylinder-problem.schema';

const refused = (code: string) => ({ response: { code } });
const DAY = 86_400_000;
const { REPLACEMENT, MONEY } = CylinderProblemWish;

const customer = { userId: 'c1', role: Role.CONSUMER, agencyId: 'ag1' } as any;
const admin = { userId: 'o1', role: Role.ADMIN, agencyId: 'ag1' } as any;
const manager = { userId: 'm1', role: Role.MANAGER, agencyId: 'ag1' } as any;

function build(
  opts: {
    problem?: any;
    truck?: Record<string, number>;
    loaded?: Record<string, number>[];
    daysAgo?: number;
    reported?: number;
    changedMeanwhile?: boolean;
  } = {},
) {
  const problem: any = {
    _id: 'p1',
    agency: 'ag1',
    customer: 'c1',
    order: 'ord1',
    cylinderType: '19',
    quantity: 1,
    wish: REPLACEMENT,
    status: CylinderProblemStatus.ASSIGNED,
    agent: 'a1',
    otp: '1234',
    ...opts.problem,
  };
  const people: Record<string, any> = {
    a1: {
      _id: 'a1',
      name: 'Raju',
      agency: 'ag1',
      role: Role.DELIVERY_AGENT,
      filledInventory: opts.truck ?? {},
    },
    a2: { _id: 'a2', name: 'Vikas', agency: 'ag1', role: Role.DELIVERY_AGENT },
    c1: {
      _id: 'c1',
      agency: 'ag1',
      role: Role.CONSUMER,
      filledInventory: { '19': 1 },
      emptyInventory: { '19': 1 },
    },
  };
  const repo = {
    create: jest.fn(async (data: any) => ({ _id: 'p1', status: 'reported', otp: null, ...data })),
    findById: jest.fn(async () => problem),
    list: jest.fn(async (_agency: string, _filters: any) => ({ data: [problem], total: 1 })),
    countReported: jest.fn(async () => opts.reported ?? 0),
    updateIf: jest.fn(async (_id: string, _where: any, patch: any) =>
      opts.changedMeanwhile ? null : { ...problem, ...patch },
    ),
  };
  const orders = {
    findByIdScopedOrThrow: jest.fn(async () => ({
      _id: 'ord1',
      consumer: 'c1',
      sourceWarehouse: 'w1',
      originQuantity: { '19': 3 },
      quantity: { '19': 1 },
    })),
    lastDeliveredAt: jest.fn(async () => new Date(Date.now() - (opts.daysAgo ?? 1) * DAY)),
    unitPriceOf: jest.fn(() => 1000),
    generateOtp: () => '5678',
    listLoadedQuantities: jest.fn(async () => opts.loaded ?? []),
    recordEvent: jest.fn(async () => undefined),
  };
  const users = {
    // As the real one: it knows only the office.
    assertManagerAllowed: jest.fn(async (user: any) => {
      if (![Role.ADMIN, Role.MANAGER].includes(user.role)) throw new Error('MANAGER_PERMISSION_DENIED');
    }),
    findByIdOrThrow: jest.fn(async (id: string) => people[id]),
    findByIdScopedOrThrow: jest.fn(async (id: string) => people[id]),
    listByAgency: jest.fn(async () => [{ _id: 'o1' }]),
    setInventory: jest.fn(async () => undefined),
  };
  const warehouses = { recordMovement: jest.fn(async () => undefined) };
  const ledger = { recordEntry: jest.fn(async () => undefined) };
  const notifications = {
    create: jest.fn(async () => undefined),
    createMany: jest.fn(async () => undefined),
  };
  const service = new CylinderProblemsService(
    repo as any,
    orders as any,
    users as any,
    { findByIdOrThrow: jest.fn(async () => ({ config: {} })) } as any,
    warehouses as any,
    ledger as any,
    notifications as any,
    { runInTransaction: (work: any) => work('ctx') } as any,
  );
  return { service, repo, orders, users, warehouses, ledger, notifications };
}

const report = (over: any = {}) => ({
  orderId: 'ord1',
  cylinderType: '19',
  quantity: 1,
  problem: CylinderProblemKind.LEAK,
  wish: REPLACEMENT,
  ...over,
});

describe('CylinderProblemsService', () => {
  it('lets a customer report what was delivered, and tells the agency', async () => {
    const { service, repo, notifications } = build();
    await service.report('ag1', customer, report());
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ customer: 'c1', order: 'ord1' }));
    expect(notifications.createMany).toHaveBeenCalledWith([expect.objectContaining({ recipientId: 'o1' })]);
  });

  it('refuses a report on another order, too many, or too late; the office may be late', async () => {
    await expect(
      build().service.report('ag1', { ...customer, userId: 'c2' }, report()),
    ).rejects.toMatchObject(refused('NOT_YOUR_ORDER'));
    // 2 of 3 were delivered, and 1 is already reported.
    await expect(
      build({ reported: 1 }).service.report('ag1', customer, report({ quantity: 2 })),
    ).rejects.toMatchObject(refused('MORE_THAN_DELIVERED'));
    await expect(
      build().service.report('ag1', customer, report({ cylinderType: '5' })),
    ).rejects.toMatchObject(refused('NOT_DELIVERED_YET'));
    const old = build({ daysAgo: 8 });
    await expect(old.service.report('ag1', customer, report())).rejects.toMatchObject(
      refused('TOO_LATE_TO_REPORT'),
    );
    await expect(old.service.report('ag1', admin, report())).resolves.toBeDefined();
  });

  it('swaps one for one, with the customer holding the same', async () => {
    const { service, users, ledger } = build({ truck: { '19': 3 }, loaded: [{ '19': 2 }] });
    await service.complete('ag1', 'p1', 'a1', '1234');
    expect(users.setInventory.mock.calls).toEqual([
      ['a1', { filledInventory: { '19': 2 }, faultyInventory: { '19': 1 } }, 'ctx'],
    ]);
    expect(ledger.recordEntry).not.toHaveBeenCalled();
  });

  it('never gives a cylinder another loaded order needs, but can load one for it', async () => {
    const { service, users, warehouses } = build({ truck: { '19': 2 }, loaded: [{ '19': 2 }] });
    await expect(service.complete('ag1', 'p1', 'a1', '1234')).rejects.toMatchObject(
      refused('NO_SPARE_TO_GIVE'),
    );
    expect(users.setInventory).not.toHaveBeenCalled();
    await service.load('ag1', 'p1', 'a1');
    expect(warehouses.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        type: FactoryMovementType.ORDER_DISPATCH,
        changes: { filled: { '19': -1 } },
      }),
    );
    expect(users.setInventory).toHaveBeenCalledWith('a1', { filledInventory: { '19': 3 } }, 'ctx');
  });

  it('takes it back for its price as an adjustment, not as a payment', async () => {
    const { service, users, ledger } = build({ problem: { wish: MONEY, quantity: 2 } });
    await service.complete('ag1', 'p1', 'a1', '1234');
    expect(users.setInventory).toHaveBeenCalledWith(
      'c1',
      { filledInventory: { '19': 0 }, emptyInventory: { '19': 0 } },
      'ctx',
    );
    expect(ledger.recordEntry).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: 'c1', amount: -2000, type: LedgerEntryType.ADJUSTMENT }),
      'ctx',
    );
  });

  it('needs the right OTP, the right agent, and an unchanged report', async () => {
    const { service } = build({ truck: { '19': 1 } });
    await expect(service.complete('ag1', 'p1', 'a1', '0000')).rejects.toMatchObject(
      refused('INVALID_DELIVERY_OTP'),
    );
    await expect(service.complete('ag1', 'p1', 'a2', '1234')).rejects.toMatchObject(
      refused('REPORT_CHANGED'),
    );
    const late = build({ truck: { '19': 1 }, changedMeanwhile: true });
    await expect(late.service.complete('ag1', 'p1', 'a1', '1234')).rejects.toMatchObject(
      refused('REPORT_CHANGED'),
    );
    expect(late.users.setInventory).not.toHaveBeenCalled();
    await expect(service.complete('ag2', 'p1', 'a1', '1234')).rejects.toMatchObject(
      refused('CYLINDER_PROBLEM_NOT_IN_AGENCY'),
    );
  });

  it('leaves money to the owner, and hides the OTP from agents and managers', async () => {
    const { service, repo } = build({ problem: { wish: MONEY } });
    await expect(service.assign('ag1', 'p1', manager, 'a2')).rejects.toMatchObject(
      refused('OWNER_DECIDES_MONEY'),
    );
    await expect(service.assign('ag1', 'p1', admin, 'a2')).resolves.toMatchObject({
      agent: 'a2',
      otp: '1234',
    });
    const agent = { userId: 'a1', role: Role.DELIVERY_AGENT } as any;
    expect((await service.list('ag1', agent, { agentId: 'a2' } as any)).data[0].otp).toBeNull();
    expect(repo.list).toHaveBeenLastCalledWith('ag1', { agentId: 'a1' });
    expect((await service.list('ag1', manager)).data[0].otp).toBeNull();
  });

  it('returns only the faulty cylinders that are on the truck', async () => {
    const { service, warehouses } = build();
    await expect(service.returnFaulty('ag1', 'a1', 'w1', { '19': 1 })).rejects.toMatchObject(
      refused('INSUFFICIENT_TRUCK_INVENTORY'),
    );
    expect(warehouses.recordMovement).not.toHaveBeenCalled();
  });
});
