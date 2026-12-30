import { OrdersService } from './orders.service';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { OrderEventType } from './schemas/order-event.schema';

function baseOrder(overrides: Record<string, any> = {}) {
  return {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: null,
    status: OrderStatus.PENDING,
    quantity: { '14.2': 1 },
    priority: null,
    expectedDeliveryBy: null,
    promisedDeliveryBy: null,
    delayFlaggedAt: null,
    ...overrides,
  };
}

function buildService(order: any, agencyOverrides: Record<string, any> = {}) {
  const ordersRepo = {
    findById: jest.fn(async () => order),
    update: jest.fn(async (id: string, patch: any) => ({ ...order, ...patch })),
  };
  const orderEvents = { create: jest.fn(async () => ({})) };
  const agenciesService = {
    findByIdOrThrow: jest.fn(async () => ({
      config: {
        defaultSlaMinutes: { enabled: true, normal: 240, high: 120, urgent: 60, ...agencyOverrides },
      },
    })),
  };
  const usersService = {
    findByIdScopedOrThrow: jest.fn(async (id: string) => ({ _id: id, name: `Agent ${id}` })),
    findByIdOrThrow: jest.fn(async (id: string) => ({ _id: id, name: `Agent ${id}` })),
  };
  const notificationsService = { createMany: jest.fn(async () => {}) };

  const service = new OrdersService(
    ordersRepo as any,
    {} as any, // cylinderTransactions
    orderEvents as any,
    agenciesService as any,
    usersService as any,
    {} as any, // warehousesService
    {} as any, // ledgerService
    notificationsService as any,
    {} as any, // agentSuggestionService
    {} as any, // attendanceService
    { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) } as any, // unitOfWork
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  return { service, ordersRepo, orderEvents, notificationsService };
}

describe('OrdersService.assignDeliveryAgent — reassignment and SLA', () => {
  it('assigns a pending order without requiring a reason', async () => {
    const { service, orderEvents } = buildService(baseOrder());

    const result: any = await service.assignDeliveryAgent('agency-1', 'order-1', 'agent-a', 'normal');

    expect(result.deliveryAgent).toBe('agent-a');
    expect(result.status).toBe(OrderStatus.ASSIGNED);
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: OrderEventType.ASSIGNED }),
      undefined,
    );
  });

  it('reassigns an already-assigned order when a reason is given', async () => {
    const { service, orderEvents, notificationsService } = buildService(
      baseOrder({ status: OrderStatus.ASSIGNED, deliveryAgent: 'agent-a' }),
    );

    const result: any = await service.assignDeliveryAgent(
      'agency-1',
      'order-1',
      'agent-b',
      'normal',
      undefined,
      'Agent unavailable',
    );

    expect(result.deliveryAgent).toBe('agent-b');
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: OrderEventType.REASSIGNED,
        metadata: expect.objectContaining({ previousAgentId: 'agent-a', newAgentId: 'agent-b' }),
      }),
      undefined,
    );
    // Both the newly assigned agent and the previous agent get notified.
    expect(notificationsService.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ recipientId: 'agent-b' }),
      expect.objectContaining({ recipientId: 'agent-a' }),
    ]);
  });

  it('rejects reassignment without a reason', async () => {
    const { service } = buildService(baseOrder({ status: OrderStatus.ASSIGNED, deliveryAgent: 'agent-a' }));

    await expect(service.assignDeliveryAgent('agency-1', 'order-1', 'agent-b', 'normal')).rejects.toThrow(
      'A reason is required to reassign an order.',
    );
  });

  it('moves a loaded order: the cylinders stay on the first truck, everyone is told', async () => {
    const failedVisit = { reason: 'not_home', note: null, at: new Date(), count: 2, waiting: true };
    const { service, notificationsService } = buildService(
      baseOrder({ status: OrderStatus.PICKED_UP, deliveryAgent: 'agent-a', failedVisit }),
    );
    // The mocked users and warehouses can't move stock: any attempt would throw.
    const result = await service.assignDeliveryAgent(
      'agency-1',
      'order-1',
      'agent-b',
      undefined,
      undefined,
      'Van broke down',
    );
    expect(result).toMatchObject({
      status: OrderStatus.ASSIGNED,
      deliveryAgent: 'agent-b',
      failedVisit: { count: 2, waiting: false },
    });
    expect(notificationsService.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ recipientId: 'agent-b' }),
      expect.objectContaining({
        recipientId: 'agent-a',
        message: expect.stringContaining('stay on your truck'),
      }),
      expect.objectContaining({ recipientId: 'consumer-1' }),
    ]);
  });

  it('refuses the same agent, a finished order, and one that changed meanwhile', async () => {
    const run = (order: any, agent = 'agent-b', later: any = order) => {
      const { service, ordersRepo } = buildService(order);
      ordersRepo.findById.mockResolvedValueOnce(order).mockResolvedValue(later);
      return service.assignDeliveryAgent('agency-1', 'order-1', agent, undefined, undefined, 'Because');
    };
    const out = baseOrder({ status: OrderStatus.IN_TRANSIT, deliveryAgent: 'agent-a' });
    await expect(run(out, 'agent-a')).rejects.toMatchObject({ response: { code: 'ALREADY_THIS_AGENT' } });
    await expect(run(out, 'agent-b', { ...out, status: OrderStatus.DELIVERED })).rejects.toMatchObject({
      response: { code: 'ORDER_CHANGED' },
    });
    for (const over of [
      { status: OrderStatus.DELIVERED },
      { status: OrderStatus.PARTIAL_DELIVERY, restNotNeeded: true },
    ]) {
      await expect(run({ ...out, ...over })).rejects.toMatchObject({
        response: { code: 'ORDER_CANNOT_BE_ASSIGNED' },
      });
    }
  });

  it('does not compute a deadline when no priority is set and no explicit date is given', async () => {
    const { service } = buildService(baseOrder());

    const result: any = await service.assignDeliveryAgent('agency-1', 'order-1', 'agent-a', null);

    expect(result.priority).toBeNull();
    expect(result.promisedDeliveryBy).toBeNull();
  });

  it('does not compute a deadline when SLA is disabled, even with a priority', async () => {
    const { service } = buildService(baseOrder(), { enabled: false });

    const result: any = await service.assignDeliveryAgent('agency-1', 'order-1', 'agent-a', 'urgent');

    expect(result.promisedDeliveryBy).toBeNull();
  });

  it('computes a deadline from SLA minutes when enabled and a priority is set', async () => {
    const { service } = buildService(baseOrder());
    const before = Date.now();

    const result: any = await service.assignDeliveryAgent('agency-1', 'order-1', 'agent-a', 'urgent');

    expect(result.promisedDeliveryBy).not.toBeNull();
    const deltaMinutes = (result.promisedDeliveryBy!.getTime() - before) / 60_000;
    expect(deltaMinutes).toBeGreaterThan(59);
    expect(deltaMinutes).toBeLessThan(61);
  });

  it('an explicit expected delivery date takes precedence over the SLA-derived one', async () => {
    const { service } = buildService(baseOrder());
    const explicit = new Date(Date.now() + 10 * 24 * 60 * 60_000);

    const result: any = await service.assignDeliveryAgent(
      'agency-1',
      'order-1',
      'agent-a',
      'urgent',
      explicit,
    );

    expect(result.promisedDeliveryBy).toEqual(explicit);
  });

  it('an explicit expected delivery date creates a deadline even with no priority', async () => {
    const { service } = buildService(baseOrder());
    const explicit = new Date(Date.now() + 5 * 24 * 60 * 60_000);

    const result: any = await service.assignDeliveryAgent('agency-1', 'order-1', 'agent-a', null, explicit);

    expect(result.promisedDeliveryBy).toEqual(explicit);
  });
});
