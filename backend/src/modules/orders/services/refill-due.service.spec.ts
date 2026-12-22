import { RefillDueService } from './refill-due.service';

const now = new Date('2026-12-22T06:00:00Z');
const daysAgo = (...days: number[]) => days.map((n) => new Date(now.getTime() - n * 86_400_000));

function setup(waiting: string[], customers: { _id: string; name: string; phone?: string }[]) {
  const movements = {
    listDeliveryDates: jest.fn().mockResolvedValue([
      { customerId: 'c1', dates: daysAgo(10, 20, 30) },
      { customerId: 'c2', dates: daysAgo(15, 25, 35) },
      { customerId: 'c3', dates: daysAgo(1, 31, 61) },
    ]),
  };
  const orders = { listCustomersWaiting: jest.fn().mockResolvedValue(waiting) };
  const users = { listActiveCustomersByIds: jest.fn().mockResolvedValue(customers) };
  return {
    service: new RefillDueService(movements as any, orders as any, users as any),
    movements,
    orders,
    users,
  };
}

describe('RefillDueService', () => {
  const both = [
    { _id: 'c1', name: 'Asha' },
    { _id: 'c2', name: 'Bilal', phone: '9876543210', address: 'secret' },
  ];

  it('scopes every read to the agency and puts the latest customer first', async () => {
    const { service, movements, orders, users } = setup([], both);
    const result = await service.list('ag1', undefined, now);
    expect(movements.listDeliveryDates).toHaveBeenCalledWith('ag1', expect.any(Date));
    expect(orders.listCustomersWaiting).toHaveBeenCalledWith('ag1');
    // c3 isn't due, so their details are never read.
    expect(users.listActiveCustomersByIds).toHaveBeenCalledWith('ag1', ['c1', 'c2']);
    expect(result.data.map((row) => [row.customer._id, row.daysLate])).toEqual([
      ['c2', 5],
      ['c1', 0],
    ]);
    expect(result.data[0].customer).toEqual({ _id: 'c2', name: 'Bilal', phone: '9876543210' });
  });

  it('skips customers who already have an order on the way', async () => {
    const { service, users } = setup(['c1'], [both[1]]);
    await service.list('ag1', undefined, now);
    expect(users.listActiveCustomersByIds).toHaveBeenCalledWith('ag1', ['c2']);
  });

  it('drops anyone not active in this agency, and keeps the total when limited', async () => {
    const one = setup([], [both[0]]);
    expect((await one.service.list('ag1', undefined, now)).total).toBe(1);
    const two = setup([], both);
    const limited = await two.service.list('ag1', 1, now);
    expect(limited.data).toHaveLength(1);
    expect(limited.total).toBe(2);
  });
});
