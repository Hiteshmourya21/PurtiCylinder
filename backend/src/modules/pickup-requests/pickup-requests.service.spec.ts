import { Role } from '../../common/enums/role.enum';
import { PickupRequestsService } from './pickup-requests.service';

const refused = (code: string) => ({ response: { code } });

function build(request: any = {}) {
  const repo = {
    create: jest.fn(async (data: any) => data),
    findById: jest.fn(async () => ({
      agency: 'ag1',
      agent: 'a1',
      customer: 'c1',
      status: 'pending',
      cylinderTypes: ['19'],
      ...request,
    })),
    resolve: jest.fn(async (_id: string, data: any) => data),
  };
  const users = {
    findByIdScopedOrThrow: jest.fn(async () => ({
      role: Role.CONSUMER,
      emptyInventory: { '19': 4 },
      filledInventory: { '19': 1 },
    })),
    findByIdOrThrow: jest.fn(async () => ({ name: 'Ravi' })),
  };
  const orders = { collectEmptiesFromCustomer: jest.fn(async (..._args: any[]) => ({ '19': 1 })) };
  const notifications = { create: jest.fn(async (_data: any) => ({})) };
  const service = new PickupRequestsService(
    repo as any,
    users as any,
    orders as any,
    notifications as any,
    {
      runInTransaction: (work: any) => work('ctx'),
    } as any,
  );
  const ask = (dto: any) => service.create('ag1', 'a1', { customerId: 'c1', ...dto });
  const taken = () => orders.collectEmptiesFromCustomer.mock.calls[0][4];
  return { service, ask, taken, notifications, repo, orders };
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
});
