import { OrderStatus } from '../../common/enums/order-status.enum';
import { CustomerCancelReason } from './dto/customer-cancel.dto';
import { OrdersService } from './orders.service';

const refused = (code: string) => ({ response: { code } });
const dto = { reason: CustomerCancelReason.MISTAKE };

function build(opts: { order?: any; allowed?: boolean; loadedMeanwhile?: boolean } = {}) {
  const order: any = {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: 'agent-1',
    status: OrderStatus.ASSIGNED,
    originQuantity: { '19': 5 },
    quantity: { '19': 5 },
    ...opts.order,
  };
  const ordersRepo = {
    findById: jest.fn(async () => order),
    cancelIfNotLoaded: jest.fn(async () =>
      opts.loadedMeanwhile ? null : { ...order, status: OrderStatus.CANCELLED },
    ),
  };
  const notifications = { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) };
  const service = new OrdersService(
    ordersRepo as any,
    {} as any,
    { create: jest.fn(async () => ({})) } as any,
    { findByIdOrThrow: jest.fn(async () => ({ config: { customersCanCancel: opts.allowed } })) } as any,
    {
      listByAgency: jest.fn(async () => [{ _id: 'admin-1' }]),
      findByIdOrThrow: jest.fn(async (id: string) => ({ _id: id })),
    } as any,
    {} as any,
    {} as any,
    notifications as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );
  const cancel = (consumer = 'consumer-1') => service.cancelByCustomer('agency-1', 'order-1', consumer, dto);
  return { cancel, ordersRepo, notifications };
}

describe('OrdersService.cancelByCustomer', () => {
  it('cancels an order nobody loaded, and tells the agency and the agent', async () => {
    const { cancel, notifications } = build();
    await expect(cancel()).resolves.toMatchObject({ status: OrderStatus.CANCELLED });
    expect(notifications.createMany).toHaveBeenCalledWith([
      expect.objectContaining({
        recipientId: 'admin-1',
        message: expect.stringContaining('Ordered by mistake'),
      }),
    ]);
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ recipientId: 'agent-1' }));
  });

  it("refuses another customer's order, and any order when the agency turned it off", async () => {
    const other = build();
    await expect(other.cancel('consumer-2')).rejects.toMatchObject(refused('NOT_YOUR_ORDER'));
    const off = build({ allowed: false });
    await expect(off.cancel()).rejects.toMatchObject(refused('CUSTOMER_CANCEL_OFF'));
    for (const { ordersRepo } of [other, off]) expect(ordersRepo.cancelIfNotLoaded).not.toHaveBeenCalled();
  });

  it('is too late once the agent loaded it or a part was given', async () => {
    const late = build({ loadedMeanwhile: true });
    await expect(late.cancel()).rejects.toMatchObject(refused('TOO_LATE_TO_CANCEL'));
    expect(late.notifications.createMany).not.toHaveBeenCalled();
    const part = build({ order: { quantity: { '19': 2 } } });
    await expect(part.cancel()).rejects.toMatchObject(refused('TOO_LATE_TO_CANCEL'));
    expect(part.ordersRepo.cancelIfNotLoaded).not.toHaveBeenCalled();
  });
});
