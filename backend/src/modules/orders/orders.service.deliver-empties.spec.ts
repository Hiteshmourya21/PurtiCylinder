import { OrdersService } from './orders.service';
import { OrderStatus } from '../../common/enums/order-status.enum';

function build(held: { empty?: number; filled?: number }) {
  const order: any = {
    _id: 'order-1',
    agency: 'agency-1',
    consumer: 'consumer-1',
    deliveryAgent: 'agent-1',
    status: OrderStatus.IN_TRANSIT,
    originQuantity: { '19': 5 },
    quantity: { '19': 5 },
    totalAmount: 5000,
    amountCollected: 0,
    pendingRepaymentAmount: 0,
    deliveryOtp: null,
  };
  const people: Record<string, any> = {
    'agent-1': { _id: 'agent-1', filledInventory: { '19': 5 }, emptyInventory: {} },
    'consumer-1': {
      _id: 'consumer-1',
      emptyInventory: held.empty == null ? {} : { '19': held.empty },
      filledInventory: held.filled == null ? {} : { '19': held.filled },
    },
  };
  const ordersRepo = {
    findById: jest.fn(async () => order),
    update: jest.fn(async (_id: string, patch: any) => ({ ...order, ...patch })),
  };
  const usersService = {
    findByIdOrThrow: jest.fn(async (id: string) => people[id]),
    setInventory: jest.fn(async () => {}),
    listByAgency: jest.fn(async () => []),
  };
  const service = new OrdersService(
    ordersRepo as any,
    { create: jest.fn(async () => ({})) } as any,
    { create: jest.fn(async () => ({})) } as any,
    { findByIdOrThrow: jest.fn(async () => ({ config: {} })) } as any,
    usersService as any,
    { getLowStockSummary: jest.fn(async () => []) } as any,
    {} as any,
    { create: jest.fn(async () => ({})), createMany: jest.fn(async () => {}) } as any,
    {} as any,
    {} as any,
    { runInTransaction: jest.fn(async (fn: any) => fn('ctx')) } as any,
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  const deliver = (delivered: number, collected: number) =>
    service.deliver('agency-1', 'order-1', 'agent-1', {
      deliveredQuantity: { '19': delivered },
      collectedEmpties: { '19': collected },
    });
  return { deliver, usersService };
}

const refused = (code: string) => ({ response: { code } });

describe('OrdersService.deliver: empties collected', () => {
  it('does not count the cylinders just delivered', async () => {
    const { deliver, usersService } = build({ empty: 10 });
    await expect(deliver(3, 11)).rejects.toMatchObject(refused('INSUFFICIENT_CUSTOMER_EMPTIES'));
    expect(usersService.setInventory).not.toHaveBeenCalled();
  });

  it('allows everything the customer held before the visit', async () => {
    const { deliver, usersService } = build({ empty: 10 });
    await deliver(3, 10);
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'consumer-1',
      { emptyInventory: { '19': 3 }, filledInventory: {} },
      'ctx',
    );
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'agent-1',
      { filledInventory: { '19': 2 }, emptyInventory: { '19': 10 } },
      'ctx',
    );
  });

  it('never takes more than the record, even as a swap for what was delivered', async () => {
    await expect(build({ empty: 2 }).deliver(3, 3)).rejects.toMatchObject(refused('INSUFFICIENT_CUSTOMER_EMPTIES'));
    await expect(build({ empty: 2 }).deliver(3, 2)).resolves.toBeDefined();
    await expect(build({}).deliver(3, 1)).rejects.toMatchObject(refused('INSUFFICIENT_CUSTOMER_EMPTIES'));
    await expect(build({}).deliver(3, 0)).resolves.toBeDefined();
  });

  it('counts older records that hold cylinders as filled', async () => {
    const { deliver, usersService } = build({ empty: 1, filled: 6 });
    await deliver(3, 7);
    expect(usersService.setInventory).toHaveBeenCalledWith(
      'consumer-1',
      { emptyInventory: { '19': 0 }, filledInventory: { '19': 3 } },
      'ctx',
    );
  });

  it.each([
    [-1, 0],
    [3, -2],
    [1.5, 0],
  ])('refuses %p delivered with %p collected', async (delivered, collected) => {
    await expect(build({ empty: 10 }).deliver(delivered, collected)).rejects.toMatchObject(
      refused('INVALID_CYLINDER_QUANTITY'),
    );
  });
});
