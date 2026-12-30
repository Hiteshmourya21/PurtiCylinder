import { OrdersService } from './orders.service';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';

const refused = (code: string) => ({ response: { code } });
const cash = (amount: number) => [{ amount, method: PaymentMethod.CASH }];

// 5 cylinders ordered at 1,000 each.
function build(opts: { allowed?: boolean; truck?: number; otherOrders?: number; order?: any } = {}) {
  const order: any = {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: 'agent-1',
    status: OrderStatus.IN_TRANSIT,
    originQuantity: { '19': 5 },
    quantity: { '19': 5 },
    unitPrices: { '19': 1000 },
    totalAmount: 5000,
    amountCollected: 0,
    amountRemaining: 5000,
    deliveryOtp: null,
    ...opts.order,
  };
  const ordersRepo = {
    addPayment: jest.fn(async () => {}),
    findById: jest.fn(async () => order),
    listLoadedQuantities: jest.fn(async () => [order.quantity, { '19': opts.otherOrders ?? 0 }]),
    update: jest.fn(async (_id: string, patch: any) => ({ ...order, ...patch })),
  };
  const usersService = {
    findByIdOrThrow: jest.fn(async (id: string) => ({
      _id: id,
      filledInventory: id === 'agent-1' ? { '19': opts.truck ?? 10 } : {},
      emptyInventory: {},
    })),
    setInventory: jest.fn(async () => {}),
    listByAgency: jest.fn(async () => [{ _id: 'admin-1' }]),
  };
  const orderEvents = { create: jest.fn(async () => ({})) };
  const notifications = { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) };
  const service = new OrdersService(
    ordersRepo as any,
    { create: jest.fn(async () => ({})) } as any,
    orderEvents as any,
    {
      findByIdOrThrow: jest.fn(async () => ({ config: { agentsCanSellExtra: opts.allowed ?? true } })),
    } as any,
    usersService as any,
    { getLowStockSummary: jest.fn(async () => []) } as any,
    {} as any,
    notifications as any,
    {} as any,
    {} as any,
    { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) } as any,
    {} as any,
  );
  const deliver = (deliveredQuantity: Record<string, number>, payments?: any[]): Promise<any> =>
    service.deliver('agency-1', 'order-1', 'agent-1', { deliveredQuantity, payments });
  return { deliver, usersService, orderEvents, notifications };
}

describe('OrdersService.deliver: more than ordered', () => {
  it('is refused unless the owner allows it', async () => {
    const { deliver, usersService } = build({ allowed: false });
    await expect(deliver({ '19': 6 }, cash(5000))).rejects.toMatchObject(
      refused('DELIVERED_EXCEEDS_REMAINING'),
    );
    expect(usersService.setInventory).not.toHaveBeenCalled();
    await expect(deliver({ '19': 5 }, cash(5000))).resolves.toMatchObject({ totalAmount: 5000 });
  });

  it('grows the order and its bill, and tells the owner and the customer', async () => {
    const { deliver, usersService, orderEvents, notifications } = build();
    await expect(deliver({ '19': 7 }, cash(7000))).resolves.toMatchObject({
      status: OrderStatus.DELIVERED,
      originQuantity: { '19': 7 },
      quantity: { '19': 0 },
      totalAmount: 7000,
      amountRemaining: 0,
      paymentStatus: PaymentStatus.PAID,
    });
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'agent-1',
      { filledInventory: { '19': 3 }, emptyInventory: {} },
      'ctx',
    );
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ metadata: expect.objectContaining({ extraQuantity: { '19': 2 } }) }),
      'ctx',
    );
    expect(notifications.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ message: expect.stringContaining('2 × 19kg more than ordered') }),
    ]);
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('₹7,000') }),
    );
  });

  it('asks for the extra even when the order itself was paid before', async () => {
    const paid = { amountCollected: 5000, amountRemaining: 0, status: OrderStatus.PARTIAL_DELIVERY };
    await expect(build({ order: paid }).deliver({ '19': 6 })).rejects.toMatchObject(
      refused('DELIVERY_PAYMENT_REQUIRED'),
    );
    await expect(build({ order: paid }).deliver({ '19': 6 }, cash(1001))).rejects.toMatchObject(
      refused('PAYMENT_EXCEEDS_DUE'),
    );
    await expect(build({ order: paid }).deliver({ '19': 6 }, cash(1000))).resolves.toMatchObject({
      amountCollected: 6000,
      amountRemaining: 0,
    });
  });

  it('never gives away cylinders that another loaded order needs', async () => {
    const opts = { truck: 10, otherOrders: 4 };
    await expect(build(opts).deliver({ '19': 7 }, cash(7000))).rejects.toMatchObject(
      refused('INSUFFICIENT_TRUCK_INVENTORY'),
    );
    await expect(build(opts).deliver({ '19': 6 }, cash(6000))).resolves.toMatchObject({ totalAmount: 6000 });
  });

  it('refuses a size that is not on the order, because it has no quoted price', async () => {
    await expect(build().deliver({ '19': 5, '5': 1 }, cash(5000))).rejects.toMatchObject(
      refused('DELIVERED_EXCEEDS_REMAINING'),
    );
  });
});
