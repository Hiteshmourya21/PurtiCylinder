import { Role } from '../../common/enums/role.enum';
import { PickupRequestsService } from './pickup-requests.service';

const refused = (code: string) => ({ response: { code } });

function build(request: any = {}, { mode = undefined as string | undefined, manager = true } = {}) {
  const repo = {
    create: jest.fn(async (data: any) => ({
      ...data,
      _id: 'r1',
      agency: data.agencyId,
      agent: data.agentId,
      customer: data.customerId,
    })),
    listForOffice: jest.fn(async () => [{ _id: 'r1' }]),
    findById: jest.fn(async () => ({
      _id: 'r1',
      agency: 'ag1',
      agent: 'a1',
      customer: 'c1',
      status: 'pending',
      cylinderTypes: ['19'],
      ...request,
    })),
    resolve: jest.fn(async (_id: string, data: any) => ({
      agency: 'ag1',
      agent: 'a1',
      customer: 'c1',
      ...data,
    })),
  };
  const users = {
    findByIdScopedOrThrow: jest.fn(async () => ({
      role: Role.CONSUMER,
      emptyInventory: { '19': 4 },
      filledInventory: { '19': 1 },
    })),
    findByIdOrThrow: jest.fn(async () => ({ name: 'Ravi' })),
    listByAgency: jest.fn(async () => [{ _id: 'owner' }]),
    hasManagerPermission: jest.fn(async () => manager),
    managerActionRequiresApproval: jest.fn(async () => false),
  };
  const orders = { collectEmptiesFromCustomer: jest.fn(async (..._args: any[]) => ({ '19': 1 })) };
  const notifications = { create: jest.fn(async (_data: any) => ({})) };
  const service = new PickupRequestsService(
    repo as any,
    users as any,
    { findByIdOrThrow: async () => ({ config: { pickupWithoutPhoneMode: mode } }) } as any,
    orders as any,
    notifications as any,
    {
      runInTransaction: (work: any) => work('ctx'),
    } as any,
  );
  const ask = (dto: any) => service.create('ag1', 'a1', { customerId: 'c1', ...dto });
  const taken = () => orders.collectEmptiesFromCustomer.mock.calls[0][4];
  const told = () => notifications.create.mock.calls.map(([data]) => data.recipientId);
  return { service, ask, taken, told, notifications, repo, orders, users };
}

describe('PickupRequestsService', () => {
  it('counts only the first of two answers', async () => {
    for (const approve of [true, false]) {
      const { service, repo, notifications } = build();
      repo.resolve.mockResolvedValue(null as any);
      await expect(service.respond('ag1', 'r1', 'c1', approve)).rejects.toMatchObject(
        refused('PICKUP_REQUEST_ALREADY_RESOLVED'),
      );
      expect(notifications.create).not.toHaveBeenCalled();
    }
  });

  it('asks for the number the agent typed', async () => {
    const { ask, notifications } = build();
    await expect(ask({ quantities: { '19': 2, '5': 0 } })).resolves.toMatchObject({
      cylinderTypes: ['19'],
      requestedQuantities: { '19': 2 },
      snapshotQuantities: { '19': 5 },
    });
    expect(notifications.create.mock.calls[0][0].message).toContain('2 × 19kg');
  });

  it('refuses nothing, a broken number, and more than the customer has', async () => {
    const { ask } = build();
    for (const qty of [0, -1, 1.5, '2']) {
      await expect(ask({ quantities: { '19': qty } })).rejects.toMatchObject(
        refused('INVALID_CYLINDER_QUANTITY'),
      );
    }
    await expect(ask({ quantities: { '19': 6 } })).rejects.toMatchObject(refused('PICKUP_EXCEEDS_HELD'));
  });

  it('takes what the customer confirms, never more than was asked', async () => {
    const asked = { requestedQuantities: { '19': 3 } };
    for (const [confirmed, expected] of [
      [undefined, 3],
      [{ '19': 2 }, 2],
      [{ '19': 5 }, 3],
    ] as const) {
      const { service, taken } = build(asked);
      await service.respond('ag1', 'r1', 'c1', true, confirmed);
      expect(taken()).toEqual({ '19': expected });
    }
  });

  it('still answers requests from before numbers existed', async () => {
    const { service, taken } = build();
    await service.respond('ag1', 'r1', 'c1', true);
    expect(taken()).toBeUndefined();
  });

  describe('when the customer has no phone', () => {
    const quantities = { '19': 2 };
    const owner = { userId: 'owner', agencyId: 'ag1', role: Role.ADMIN } as any;
    const noPhone = { noPhone: true, requestedQuantities: { '19': 3 } };

    it('asks the office, unless Settings says something else', async () => {
      const { ask, told, orders, notifications } = build();
      await expect(ask({ quantities, noPhone: true })).resolves.toMatchObject({ noPhone: true });
      expect(told()).toEqual(['owner']);
      expect(notifications.create.mock.calls[0][0].requestRef).toBe('pickup:r1');
      expect(orders.collectEmptiesFromCustomer).not.toHaveBeenCalled();
    });

    it('refuses when it is not allowed', async () => {
      const { ask, repo } = build({}, { mode: 'off' });
      await expect(ask({ quantities, noPhone: true })).rejects.toMatchObject(
        refused('PICKUP_WITHOUT_PHONE_OFF'),
      );
      expect(repo.create).not.toHaveBeenCalled();
      await expect(ask({ quantities })).resolves.toBeDefined();
    });

    it('collects at once when allowed, in one transaction, under the name of the agent', async () => {
      const { ask, repo, orders, told } = build({}, { mode: 'allowed' });
      await expect(ask({ quantities, noPhone: true })).resolves.toMatchObject({
        status: 'approved',
        answeredBy: 'a1',
      });
      expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ noPhone: true }), 'ctx');
      expect(orders.collectEmptiesFromCustomer).toHaveBeenCalledWith(
        'ag1',
        'a1',
        'c1',
        ['19'],
        quantities,
        'a1',
        'ctx',
      );
      expect(told()).toEqual(['c1']);
    });

    it('needs a number', async () => {
      const { ask } = build();
      await expect(ask({ cylinderTypes: ['19'], noPhone: true })).rejects.toMatchObject(
        refused('INVALID_CYLINDER_QUANTITY'),
      );
    });

    it('lets the office approve fewer, and records who did', async () => {
      const { service, taken, orders, told } = build(noPhone);
      await expect(service.answerForCustomer(owner, 'r1', true, { '19': 1 })).resolves.toMatchObject({
        answeredBy: 'owner',
      });
      expect(taken()).toEqual({ '19': 1 });
      expect(orders.collectEmptiesFromCustomer.mock.calls[0][5]).toBe('owner');
      expect(told()).toEqual(['a1', 'c1']);
    });

    it('moves nothing when the office declines', async () => {
      const { service, orders, told, notifications } = build(noPhone);
      await service.answerForCustomer(owner, 'r1', false);
      expect(orders.collectEmptiesFromCustomer).not.toHaveBeenCalled();
      expect(told()).toEqual(['a1']);
      expect(notifications.create.mock.calls[0][0].message).toContain('Your agency declined');
    });

    it('never lets the office answer for a customer who can, or in another agency', async () => {
      await expect(build().service.answerForCustomer(owner, 'r1', true)).rejects.toMatchObject(
        refused('PICKUP_FOR_CUSTOMER_TO_ANSWER'),
      );
      const other = build({ ...noPhone, agency: 'ag2' });
      await expect(other.service.answerForCustomer(owner, 'r1', true)).rejects.toMatchObject(
        refused('PICKUP_REQUEST_NOT_IN_AGENCY'),
      );
    });

    it('needs a manager who may complete deliveries without asking', async () => {
      const manager = { ...owner, role: Role.MANAGER };
      const denied = build(noPhone, { manager: false });
      const asks = build(noPhone);
      asks.users.managerActionRequiresApproval.mockResolvedValue(true);
      for (const { service } of [denied, asks]) {
        await expect(service.answerForCustomer(manager, 'r1', true)).rejects.toMatchObject(
          refused('MANAGER_PERMISSION_DENIED'),
        );
        expect(await service.listForOffice(manager)).toEqual([]);
      }
      expect(await build().service.listForOffice(manager)).toHaveLength(1);
    });
  });
});
