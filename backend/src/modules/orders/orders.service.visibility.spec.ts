import { OrdersService } from './orders.service';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

function asUser(role: Role, userId: string): AuthenticatedUser {
  return { userId, role, agencyId: 'agency-1' } as AuthenticatedUser;
}

function fullOrder(overrides: Record<string, any> = {}) {
  return {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: { _id: 'consumer-1', name: 'Consumer One' },
    deliveryAgent: { _id: 'agent-1', name: 'Agent One' },
    status: OrderStatus.ASSIGNED,
    deliveryOtp: '1234',
    ...overrides,
  };
}

function buildService(
  overrides: {
    order?: any;
    listResult?: { data: any[]; total: number };
  } = {},
) {
  const order = overrides.order ?? fullOrder();
  const listResult = overrides.listResult ?? { data: [order], total: 1 };
  const ordersRepo = {
    findByIdWithFullRelations: jest.fn(async () => order),
    list: jest.fn(async () => listResult),
  };

  const service = new OrdersService(
    ordersRepo as any,
    {} as any, // cylinderTransactions
    {} as any, // orderEvents
    {} as any, // agenciesService
    { findCustomerIds: jest.fn(async () => ['consumer-1', 'consumer-2']) } as any, // usersService
    {} as any, // warehousesService
    {} as any, // ledgerService
    {} as any, // notificationsService
    {} as any, // agentSuggestionService
    {} as any, // attendanceService
    {} as any, // unitOfWork
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  return { service, ordersRepo };
}

describe('OrdersService.getDetailForUser — role-scoped ownership', () => {
  it('allows a delivery agent to view an order assigned to them', async () => {
    const { service } = buildService();
    const result = await service.getDetailForUser(
      'order-1',
      'agency-1',
      asUser(Role.DELIVERY_AGENT, 'agent-1'),
    );
    expect(result._id).toBe('order-1');
  });

  it('rejects a delivery agent viewing an order assigned to a different agent', async () => {
    const { service } = buildService();
    await expect(
      service.getDetailForUser('order-1', 'agency-1', asUser(Role.DELIVERY_AGENT, 'agent-2')),
    ).rejects.toThrow('This is not your order.');
  });

  it('rejects a delivery agent viewing an unassigned order', async () => {
    const { service } = buildService({
      order: fullOrder({ deliveryAgent: null, status: OrderStatus.PENDING }),
    });
    await expect(
      service.getDetailForUser('order-1', 'agency-1', asUser(Role.DELIVERY_AGENT, 'agent-1')),
    ).rejects.toThrow('This is not your order.');
  });

  it('strips the delivery OTP for an agent viewing their own order', async () => {
    const { service } = buildService();
    const result = await service.getDetailForUser(
      'order-1',
      'agency-1',
      asUser(Role.DELIVERY_AGENT, 'agent-1'),
    );
    expect(result.deliveryOtp).toBeUndefined();
  });

  it("still rejects a consumer viewing someone else's order (no regression)", async () => {
    const { service } = buildService();
    await expect(
      service.getDetailForUser('order-1', 'agency-1', asUser(Role.CONSUMER, 'consumer-2')),
    ).rejects.toThrow('This is not your order.');
  });

  it('allows the owning consumer and an admin through unchanged', async () => {
    const { service } = buildService();
    await expect(
      service.getDetailForUser('order-1', 'agency-1', asUser(Role.CONSUMER, 'consumer-1')),
    ).resolves.toMatchObject({ _id: 'order-1' });
    await expect(
      service.getDetailForUser('order-1', 'agency-1', asUser(Role.ADMIN, 'admin-1')),
    ).resolves.toMatchObject({ _id: 'order-1' });
  });
});

describe('OrdersService.listForUser — delivery-agent scoping', () => {
  it('always forces the filter to the agent\'s own orders, ignoring an "unassigned" filter value', async () => {
    const { service, ordersRepo } = buildService();
    await service.listForUser('agency-1', asUser(Role.DELIVERY_AGENT, 'agent-1'), {
      deliveryAgent: 'unassigned',
    });
    expect(ordersRepo.list).toHaveBeenCalledWith(
      expect.objectContaining({ agency: 'agency-1', deliveryAgent: 'agent-1' }),
      expect.anything(),
    );
  });

  it("always forces the filter to the agent's own orders, ignoring an explicit other-agent id", async () => {
    const { service, ordersRepo } = buildService();
    await service.listForUser('agency-1', asUser(Role.DELIVERY_AGENT, 'agent-1'), {
      deliveryAgent: 'agent-2',
    });
    expect(ordersRepo.list).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryAgent: 'agent-1' }),
      expect.anything(),
    );
  });

  it('lets an admin filter by an explicit agent id', async () => {
    const { service, ordersRepo } = buildService();
    await service.listForUser('agency-1', asUser(Role.ADMIN, 'admin-1'), { deliveryAgent: 'agent-2' });
    expect(ordersRepo.list).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryAgent: 'agent-2' }),
      expect.anything(),
    );
  });

  it('lets an admin filter by "unassigned" (deliveryAgent: null)', async () => {
    const { service, ordersRepo } = buildService();
    await service.listForUser('agency-1', asUser(Role.ADMIN, 'admin-1'), { deliveryAgent: 'unassigned' });
    expect(ordersRepo.list).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryAgent: null }),
      expect.anything(),
    );
  });

  it('searches by customer and order number, and only inside what the caller may see', async () => {
    const { service, ordersRepo } = buildService();
    await service.listForUser('agency-1', asUser(Role.CONSUMER, 'consumer-1'), { search: ' #42 ' });
    expect(ordersRepo.list).toHaveBeenCalledWith(
      {
        $and: [
          { agency: 'agency-1', consumer: 'consumer-1' },
          {
            $or: [
              { consumer: { $in: ['consumer-1', 'consumer-2'] } },
              { _id: { $in: ['#42', 'agency-1-o-000042'] } },
            ],
          },
        ],
      },
      expect.anything(),
    );
  });
});
