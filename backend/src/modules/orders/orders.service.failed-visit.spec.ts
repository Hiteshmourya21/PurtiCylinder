import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { FailedVisitReason } from './dto/failed-visit.dto';
import { OrdersService } from './orders.service';

const admin: any = { userId: 'admin-1', role: Role.ADMIN, agencyId: 'agency-1' };
const refused = (code: string) => ({ response: { code } });
const visit = { reason: FailedVisitReason.NOT_HOME, note: ' locked ' };

function build(over: Record<string, unknown> = {}) {
  const order: any = {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: 'agent-1',
    sourceWarehouse: 'wh-1',
    status: OrderStatus.IN_TRANSIT,
    originQuantity: { '19': 10 },
    quantity: { '19': 10 },
    deliveryOtp: '1234',
    failedVisit: null,
    ...over,
  };
  const ordersRepo = {
    existsActiveForAgent: jest.fn(async () => false),
    findById: jest.fn(async () => order),
    update: jest.fn(async (_id: string, patch: any) => Object.assign(order, patch)),
  };
  const notifications = { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) };
  const usersService = {
    assertManagerAllowed: jest.fn(async () => {}),
    listByAgency: jest.fn(async () => [{ _id: 'admin-1' }]),
    setInventory: jest.fn(async () => {}),
  };
  const warehouses = { recordMovement: jest.fn(async () => {}) };
  const service = new OrdersService(
    ordersRepo as any,
    {} as any,
    { create: jest.fn(async () => ({})) } as any,
    {} as any,
    usersService as any,
    warehouses as any,
    {} as any,
    notifications as any,
    {} as any,
    {} as any,
    { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) } as any,
    {} as any,
  );
  const report = (agent = 'agent-1') => service.reportFailedVisit('agency-1', 'order-1', agent, visit);
  return { service, order, report, notifications, usersService, warehouses };
}

describe('OrdersService: could not deliver', () => {
  it('keeps the cylinders on the truck, frees the agent and tells the agency and the customer', async () => {
    const { report, notifications, usersService } = build();
    const result: any = await report();
    expect(result).toMatchObject({
      status: OrderStatus.PICKED_UP,
      failedVisit: { reason: 'not_home', note: 'locked', count: 1, waiting: true },
    });
    expect(result.deliveryOtp).toBeUndefined();
    expect(usersService.setInventory).not.toHaveBeenCalled();
    expect(notifications.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ recipientId: 'admin-1', title: 'Could not deliver' }),
    ]);
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ recipientId: 'consumer-1' }));
  });

  it('lets the agent go again only after the agency says so', async () => {
    const { service, report, order } = build();
    await report();
    const start = () => service.markInTransit('agency-1', 'order-1', 'agent-1');
    await expect(start()).rejects.toMatchObject(refused('WAITING_FOR_AGENCY'));
    await expect(
      service.deliver('agency-1', 'order-1', 'agent-1', { deliveredQuantity: { '19': 1 } } as any),
    ).rejects.toMatchObject(refused('WAITING_FOR_AGENCY'));
    await service.allowAnotherVisit('agency-1', 'order-1', admin);
    await expect(start()).resolves.toMatchObject({ status: OrderStatus.IN_TRANSIT });
    await report();
    expect(order.failedVisit.count).toBe(2);
  });

  it('refuses another agent, an order that is not out, and a decision nobody asked for', async () => {
    await expect(build().report('agent-2')).rejects.toMatchObject(refused('NOT_ASSIGNED_TO_YOU'));
    await expect(build({ status: OrderStatus.PICKED_UP }).report()).rejects.toMatchObject(
      refused('ORDER_NOT_DELIVERABLE'),
    );
    await expect(build().service.allowAnotherVisit('agency-1', 'order-1', admin)).rejects.toMatchObject(
      refused('NO_FAILED_VISIT'),
    );
  });

  it('cancels with the cylinders left on the truck, but never once a part was given', async () => {
    const loaded = { status: OrderStatus.PICKED_UP };
    const { service, warehouses, usersService } = build(loaded);
    await service.cancel('agency-1', 'order-1', 'admin-1', undefined, false, undefined, false);
    expect(warehouses.recordMovement).not.toHaveBeenCalled();
    expect(usersService.setInventory).not.toHaveBeenCalled();
    await expect(
      build({ ...loaded, quantity: { '19': 4 } }).service.cancel('agency-1', 'order-1', 'admin-1'),
    ).rejects.toMatchObject(refused('ORDER_PARTLY_DELIVERED'));
  });
});
