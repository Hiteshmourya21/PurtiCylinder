import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { Role } from '../../common/enums/role.enum';
import { ApprovalsService } from './approvals.service';

const at = (day: number) => new Date(Date.UTC(2026, 0, day));
const user = (role: Role) => ({ userId: 'me', agencyId: 'ag1', role }) as any;

function build(opts: { allowed?: ManagerPermissionKey[]; features?: string[]; noPhone?: boolean } = {}) {
  const features = opts.features ?? ['deliveryPro', 'managingPro'];
  const orders = {
    listForUser: jest.fn(async (_agency: string, _user: any, filters: any) => ({
      data: filters.completionPending
        ? [{ _id: 'o1', completionRequest: { status: 'pending', at: at(5) } }]
        : filters.extraLoadPending
          ? [
              { _id: 'o2', extraLoad: { requestedAt: at(9) }, updatedAt: at(1) },
              { _id: 'o3', extraLoad: {}, updatedAt: at(2) },
            ]
          : [{ _id: 'o4', createdAt: at(3) }],
    })),
  };
  const users = {
    hasManagerPermission: jest.fn(
      async (actor: any, key: ManagerPermissionKey) =>
        actor.role === Role.ADMIN || (opts.allowed ?? []).includes(key),
    ),
  };
  const agencies = {
    hasFeature: jest.fn(async (_id: string, feature: string) => features.includes(feature)),
  };
  const managerActions = {
    listForAgency: jest.fn(async () => ({ data: [{ _id: 'm1', createdAt: at(7) }] })),
  };
  const problems = {
    list: jest.fn(async () => ({
      data: [
        { _id: 'p1', wish: 'money', createdAt: at(4) },
        { _id: 'p2', wish: 'cylinder', createdAt: at(6) },
      ],
    })),
  };
  const dayClose = { listWaiting: jest.fn(async () => [{ _id: 'h1', submittedAt: at(8) }]) };
  const pickups = {
    listForCustomer: jest.fn(async () => ({ data: [{ _id: 'k1', createdAt: at(1) }] })),
    listForOffice: jest.fn(async () => (opts.noPhone ? [{ _id: 'k2', createdAt: at(4) }] : [])),
  };
  let pendingRefs: (actor: any) => Promise<string[]> = async () => [];
  const notifications = { usePendingRequests: jest.fn((source: any) => (pendingRefs = source)) };
  const service = new ApprovalsService(
    orders as any,
    users as any,
    agencies as any,
    managerActions as any,
    problems as any,
    dayClose as any,
    pickups as any,
    notifications as any,
  );
  service.onModuleInit();
  const refs = async (role: Role) => (await service.listFor(user(role))).data.map(({ ref }) => ref);
  return { service, refs, pickups, orders, pendingRefs: (role: Role) => pendingRefs(user(role)) };
}

describe('ApprovalsService', () => {
  it('gives the owner every request, newest first', async () => {
    expect(await build().refs(Role.ADMIN)).toEqual([
      'extra_load:o2',
      'handover:h1',
      'manager_action:m1',
      'cylinder_problem:p2',
      'completion:o1',
      'cylinder_problem:p1',
      'delivery_slot:o4',
      'extra_load:o3',
    ]);
  });

  it('asks the office for a customer without a phone', async () => {
    expect(await build({ noPhone: true }).refs(Role.ADMIN)).toContain('pickup:k2');
  });

  it('cuts the list short but counts everything', async () => {
    const { data, total } = await build().service.listFor(user(Role.ADMIN), 2);
    expect(data).toHaveLength(2);
    expect(total).toBe(8);
  });

  it('leaves out what the plan does not have', async () => {
    const refs = await build({ features: [] }).refs(Role.ADMIN);
    expect(refs).not.toContain('delivery_slot:o4');
    expect(refs).not.toContain('manager_action:m1');
  });

  it('gives a manager only what they may decide: never cash, money back or their own requests', async () => {
    expect(await build().refs(Role.MANAGER)).toEqual([]);
    expect(await build({ allowed: [ManagerPermissionKey.COMPLETE_DELIVERY] }).refs(Role.MANAGER)).toEqual([
      'completion:o1',
    ]);
    expect(await build({ allowed: Object.values(ManagerPermissionKey) }).refs(Role.MANAGER)).toEqual([
      'extra_load:o2',
      'cylinder_problem:p2',
      'completion:o1',
      'delivery_slot:o4',
      'extra_load:o3',
    ]);
  });

  it('gives a customer their own pickups, and an agent nothing', async () => {
    const { refs, pickups, orders } = build();
    expect(await refs(Role.CONSUMER)).toEqual(['pickup:k1']);
    expect(pickups.listForCustomer).toHaveBeenCalledWith(
      'ag1',
      'me',
      expect.objectContaining({ status: 'pending' }),
    );
    expect(await refs(Role.DELIVERY_AGENT)).toEqual([]);
    expect(orders.listForUser).not.toHaveBeenCalled();
  });

  it('tells notifications what still waits for that person', async () => {
    expect(await build().pendingRefs(Role.CONSUMER)).toEqual(['pickup:k1']);
  });
});
