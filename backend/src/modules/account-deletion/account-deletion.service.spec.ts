import { Role } from '../../common/enums/role.enum';
import { AccountDeletionScheduler } from './account-deletion.scheduler';
import { AccountDeletionService } from './account-deletion.service';

const customer = {
  _id: 'c1',
  name: 'Ramesh',
  role: Role.CONSUMER,
  agency: 'ag1',
  udharBalanceCache: 0,
  filledInventory: {},
  emptyInventory: {},
};
const agent = { _id: 'a1', name: 'Ravi', role: Role.DELIVERY_AGENT, agency: 'ag1' };
const owner = { _id: 'o1', name: 'Asha', role: Role.ADMIN, agency: 'ag1' };
const manager = { _id: 'm1', name: 'Meena', role: Role.MANAGER, agency: 'ag1' };

function build({
  user = customer as any,
  openOrders = 0,
  cash = 0,
  waiting = null as any,
  isNew = true,
} = {}) {
  const calls: string[] = [];
  const log = (name: string) => jest.fn(async (..._args: any[]): Promise<any> => void calls.push(name));
  const all: any[] = [customer, agent, owner, manager].map((u) => (u._id === user._id ? user : u));
  const byId = (id: string) => all.find((u) => u._id === id);
  const requests = {
    open: jest.fn(async (data: any) => ({ request: { ...data, requestedAt: new Date(0) }, isNew })),
    findWaiting: jest.fn(async () => waiting),
    findWaitingById: jest.fn(async () => waiting),
    listWaiting: jest.fn(async () => (waiting ? [waiting] : [])),
    listWaitingWithNames: jest.fn(async (): Promise<any[]> => []),
    finish: jest.fn(async (id: string, status: string) => void calls.push(`${status}:${id}`)),
  };
  const users = {
    assertPassword: jest.fn(async () => undefined),
    findByIdOrThrow: jest.fn(async (id: string) => byId(id)),
    findByIdScopedOrThrow: jest.fn(async (id: string, agencyId: string) => {
      if (agencyId !== 'ag1') throw new Error('USER_NOT_IN_AGENCY');
      return byId(id);
    }),
    listByAgency: jest.fn(async (_agency: string, role?: Role) =>
      all.filter((u) => !role || u.role === role),
    ),
    erasePersonalData: jest.fn(async (id: string) => void calls.push(`user:${id}`)),
  };
  const agencies = { findByIdOrThrow: jest.fn(async () => ({ owner: 'o1' })), archive: log('archive') };
  const orders = {
    countOpenForCustomer: jest.fn(async () => openOrders),
    countActiveForAgent: jest.fn(async () => openOrders),
  };
  const notifications = { deleteForUser: log('notifications'), createMany: log('notify') };
  const attendance = { erasePersonalData: log('attendance') };
  const service = new AccountDeletionService(
    requests as any,
    users as any,
    agencies as any,
    orders as any,
    { uncountedFor: jest.fn(async () => cash) } as any,
    notifications as any,
    attendance as any,
    { eraseUser: log('pending') } as any,
    { eraseUser: log('audit') } as any,
    { deleteForEntity: log('insights') } as any,
    { sendOwnerDeletionAlert: log('mail') } as any,
    { eraseBuyer: log('invoices') } as any,
    { eraseForCustomer: log('photos') } as any,
    { countOpen: jest.fn(async () => 0), eraseForCustomer: log('problems') } as any,
  );
  return { service, calls, requests, users, agencies, notifications, attendance };
}
const as = (user: any) => ({ userId: user._id, role: user.role, agencyId: 'ag1' }) as any;

describe('AccountDeletionService', () => {
  it('deletes at once when nothing is open, the user last', async () => {
    const t = build();
    const state = await t.service.requestOwn(as(customer), 'pw');
    expect(state).toMatchObject({ deleted: true, blockers: [] });
    expect(t.calls).toEqual([
      'notifications',
      'attendance',
      'pending',
      'audit',
      'insights',
      'invoices',
      'photos',
      'problems',
      'user:c1',
      'done:c1',
    ]);
  });

  it('does nothing when the password is wrong', async () => {
    const t = build();
    t.users.assertPassword.mockRejectedValue(new Error('INVALID_CURRENT_PASSWORD'));
    await expect(t.service.requestOwn(as(customer), 'x')).rejects.toThrow();
    expect(t.requests.open).not.toHaveBeenCalled();
    expect(t.calls).toEqual([]);
  });

  it.each([
    ['udhar', 'udhar', { udharBalanceCache: 500 }, 500],
    ['money the agency owes back', 'udhar', { udharBalanceCache: -200 }, -200],
    ['cylinders', 'cylinders', { filledInventory: { '14.2': 2 }, emptyInventory: { '14.2': 1 } }, 3],
  ])('waits for %s', async (_name, type, patch, amount) => {
    const t = build({ user: { ...customer, ...patch } });
    const state = await t.service.requestOwn(as(customer), 'pw');
    expect(state.deleted).toBe(false);
    expect(state.blockers).toEqual([{ type, amount }]);
    expect(t.calls).toEqual(['notify']);
  });

  it('lists every open item of an agent', async () => {
    const t = build({ user: { ...agent, filledInventory: { '19': 4 } }, openOrders: 2, cash: 900 });
    const { blockers } = await t.service.getOwnState(as(agent));
    expect(blockers).toEqual([
      { type: 'open_orders', amount: 2 },
      { type: 'cash', amount: 900 },
      { type: 'cylinders', amount: 4 },
    ]);
  });

  it('tells the admins only once', async () => {
    const t = build({ openOrders: 1, isNew: false });
    await t.service.requestOwn(as(customer), 'pw');
    expect(t.notifications.createMany).not.toHaveBeenCalled();
  });

  it('sends an owner to the platform and deletes nothing', async () => {
    const t = build();
    const state = await t.service.requestOwn(as(owner), 'pw');
    expect(state).toMatchObject({ deleted: false, closesAgency: true });
    expect(t.calls).toEqual(['mail']);
  });

  it('lets an admin skip open items only with force', async () => {
    const waits = build({ openOrders: 1 });
    expect((await waits.service.requestFor('ag1', 'o1', 'c1', false)).deleted).toBe(false);
    const forced = build({ openOrders: 1 });
    expect((await forced.service.requestFor('ag1', 'o1', 'c1', true)).deleted).toBe(true);
  });

  it('refuses an admin account and a user of another agency', async () => {
    const t = build();
    await expect(t.service.requestFor('ag1', 'x', 'o1', true)).rejects.toThrow();
    await expect(t.service.requestFor('ag2', 'x', 'c1', true)).rejects.toThrow('USER_NOT_IN_AGENCY');
    await expect(t.service.getStateFor('ag2', 'c1')).rejects.toThrow('USER_NOT_IN_AGENCY');
    expect(t.calls).toEqual([]);
  });

  it('refuses a second deletion', async () => {
    const t = build({ user: { ...customer, deletedAt: new Date() } });
    await expect(t.service.requestFor('ag1', 'o1', 'c1', true)).rejects.toThrow();
    expect(t.calls).toEqual([]);
  });

  it('closes the agency for an owner: archive first, owner last', async () => {
    const t = build({ waiting: { _id: 'r1', user: 'o1' } });
    expect(await t.service.completeByPlatform('r1')).toEqual({ erased: 4 });
    expect(t.calls[0]).toBe('archive');
    expect(t.calls.filter((c) => c.startsWith('user:'))).toEqual([
      'user:c1',
      'user:a1',
      'user:m1',
      'user:o1',
    ]);
  });

  it('leaves the agency alone when the platform completes a customer', async () => {
    const t = build({ waiting: { _id: 'r1', user: 'c1' }, openOrders: 3 });
    expect(await t.service.completeByPlatform('r1')).toEqual({ erased: 1 });
    expect(t.agencies.archive).not.toHaveBeenCalled();
  });

  it('keeps the request waiting when a step fails', async () => {
    const t = build();
    t.attendance.erasePersonalData.mockRejectedValue(new Error('db'));
    await expect(t.service.requestOwn(as(customer), 'pw')).rejects.toThrow('db');
    expect(t.users.erasePersonalData).not.toHaveBeenCalled();
    expect(t.requests.finish).not.toHaveBeenCalled();
  });

  it('finishes a settled request, never an owner or an unsettled one', async () => {
    expect(await build().service.finishIfSettled('c1')).toBe(true);
    expect(await build().service.finishIfSettled('o1')).toBe(false);
    expect(await build({ openOrders: 1 }).service.finishIfSettled('c1')).toBe(false);
  });
});

describe('AccountDeletionScheduler', () => {
  it('goes on after one failure', async () => {
    const service = {
      listWaitingUserIds: jest.fn(async () => ['x', 'y']),
      finishIfSettled: jest.fn(async (id: string) => {
        if (id === 'x') throw new Error('boom');
        return true;
      }),
    };
    const scheduler = new AccountDeletionScheduler(service as any);
    jest.spyOn((scheduler as any).logger, 'error').mockImplementation(() => undefined);
    await scheduler.finishSettled();
    expect(service.finishIfSettled).toHaveBeenCalledTimes(2);
  });
});
