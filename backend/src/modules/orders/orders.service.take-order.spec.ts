import { OrdersService } from './orders.service';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { OrderEventType } from './schemas/order-event.schema';

const refused = (code: string) => ({ response: { code } });

function build(opts: { allowed?: boolean; order?: any; free?: boolean } = {}) {
  const order: any = {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: null,
    status: OrderStatus.PENDING,
    priority: null,
    expectedDeliveryBy: null,
    deliveryOtp: '1234',
    ...opts.order,
  };
  const ordersRepo = {
    findById: jest.fn(async () => order),
    assignIfPending: jest.fn(
      async (_id: string, _agency: string, agentId: string, promisedDeliveryBy: any) =>
        opts.free === false
          ? null
          : { ...order, deliveryAgent: agentId, status: OrderStatus.ASSIGNED, promisedDeliveryBy },
    ),
  };
  const orderEvents = { create: jest.fn(async () => ({})) };
  const agenciesService = {
    findByIdOrThrow: jest.fn(async () => ({
      config: {
        agentsCanTakeOrders: opts.allowed,
        defaultSlaMinutes: { enabled: true, normal: 240, high: 120, urgent: 60 },
      },
    })),
  };
  const usersService = {
    listByAgency: jest.fn(async () => [{ _id: 'admin-1' }]),
    findByIdOrThrow: jest.fn(async (id: string) => ({ _id: id, name: 'Ravi' })),
  };
  const notificationsService = { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) };
  const service = new OrdersService(
    ordersRepo as any,
    {} as any,
    orderEvents as any,
    agenciesService as any,
    usersService as any,
    {} as any,
    {} as any,
    notificationsService as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );
  return { service, ordersRepo, orderEvents, usersService, notificationsService };
}

describe('OrdersService.takeOrder', () => {
  it.each([undefined, false])('is refused while the setting is %s', async (allowed) => {
    const { service, ordersRepo } = build({ allowed });
    await expect(service.takeOrder('agency-1', 'order-1', 'agent-1')).rejects.toMatchObject(
      refused('TAKING_ORDERS_OFF'),
    );
    expect(ordersRepo.assignIfPending).not.toHaveBeenCalled();
  });

  it('gives the order to the agent and tells the owner and the customer', async () => {
    const { service, ordersRepo, orderEvents, usersService, notificationsService } = build({ allowed: true });
    const result: any = await service.takeOrder('agency-1', 'order-1', 'agent-1');

    expect(ordersRepo.assignIfPending).toHaveBeenCalledWith('order-1', 'agency-1', 'agent-1', null);
    expect(result.status).toBe(OrderStatus.ASSIGNED);
    expect(result.deliveryOtp).toBeUndefined();
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: OrderEventType.ASSIGNED, actorId: 'agent-1' }),
      undefined,
    );
    expect(usersService.listByAgency).toHaveBeenCalledWith('agency-1', Role.ADMIN);
    expect(notificationsService.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ recipientId: 'admin-1', relatedOrderId: 'order-1' }),
    ]);
    expect(notificationsService.create).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: 'consumer-1' }),
    );
  });

  it('keeps the deadline that comes with the priority', async () => {
    const { service, ordersRepo } = build({ allowed: true, order: { priority: 'urgent' } });
    await service.takeOrder('agency-1', 'order-1', 'agent-1');
    expect((ordersRepo.assignIfPending.mock.calls[0] as any[])[3]).toBeInstanceOf(Date);
  });

  it('refuses the second of two agents and tells nobody', async () => {
    const { service, orderEvents, notificationsService } = build({ allowed: true, free: false });
    await expect(service.takeOrder('agency-1', 'order-1', 'agent-2')).rejects.toMatchObject(
      refused('ORDER_ALREADY_TAKEN'),
    );
    expect(orderEvents.create).not.toHaveBeenCalled();
    expect(notificationsService.create).not.toHaveBeenCalled();
  });

  it('answers a second tap by the same agent without taking it again', async () => {
    const { service, ordersRepo } = build({
      allowed: true,
      order: { status: OrderStatus.ASSIGNED, deliveryAgent: 'agent-1' },
    });
    const result: any = await service.takeOrder('agency-1', 'order-1', 'agent-1');
    expect(result.deliveryOtp).toBeUndefined();
    expect(ordersRepo.assignIfPending).not.toHaveBeenCalled();
  });

  it("does not reach another agency's order", async () => {
    const { service, ordersRepo } = build({ allowed: true, order: { agency: 'agency-2' } });
    await expect(service.takeOrder('agency-1', 'order-1', 'agent-1')).rejects.toBeDefined();
    expect(ordersRepo.assignIfPending).not.toHaveBeenCalled();
  });
});
