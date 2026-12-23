import { SystemStatsService } from './system-stats.service';

const NOW = new Date('2026-12-31T19:00:00Z'); // already 1 January in India
const order = (over: object) => ({
  agencyId: 'a1', status: 'completed', count: 1, today: 0, thisMonth: 0, value: 100, collected: 100, ...over,
});

function setup(over: object = {}, limit = 512) {
  const repository = {
    databaseSize: jest.fn(async () => ({
      dataBytes: 300, indexBytes: 100, diskBytes: 150, records: 9,
      collections: [{ name: 'users', records: 1, bytes: 50 }, { name: 'orders', records: 8, bytes: 350 }],
    })),
    agencies: jest.fn(async () => [
      { id: 'a1', name: 'Old', isActive: true, planName: 'Growth', createdAt: new Date('2026-01-01') },
      { id: 'a2', name: 'New', isActive: true, planName: 'Growth', createdAt: new Date('2026-12-31T18:45:00Z') },
      { id: 'a3', name: 'Stopped', isActive: false, planName: null, createdAt: null },
    ]),
    users: jest.fn(async () => [
      { agencyId: 'a1', role: 'consumer', count: 5, udhar: 700 },
      { agencyId: 'a2', role: 'consumer', count: 2, udhar: 0 },
      { agencyId: null, role: 'platform_admin', count: 1, udhar: 0 },
    ]),
    orders: jest.fn(async () => [
      order({ count: 10, value: 1000, collected: 800 }),
      order({ agencyId: 'a2', count: 2, today: 1, thisMonth: 2, value: 200, collected: 0 }),
      order({ status: 'cancelled', count: 3, value: 900, collected: 50 }),
    ]),
    ordersByMonth: jest.fn(async () => [{ month: '2026-12', orders: 10 }]),
    cylindersDelivered: jest.fn(async () => 14),
    godowns: jest.fn(async () => ({ count: 2, full: 30, empty: 7 })),
    ...over,
  };
  return { repository, service: new SystemStatsService(repository as never, { get: () => limit } as never) };
}

describe('SystemStatsService', () => {
  it('adds up every agency, and leaves cancelled orders out of the order value', async () => {
    const stats = await setup().service.get(NOW);
    expect(stats.orders).toMatchObject({
      total: 15, today: 1, thisMonth: 2, byStatus: { completed: 12, cancelled: 3 },
    });
    // Money taken on an order that was cancelled later was still taken.
    expect(stats.money).toEqual({ orderValue: 1200, collected: 850, udhar: 700 });
    expect(stats.usersByRole).toEqual({ consumer: 7, platform_admin: 1 });
    expect(stats.agencies).toMatchObject({ total: 3, active: 2, newThisMonth: 1 });
    expect(stats.agencies.byPlan).toEqual([{ name: 'Growth', count: 2 }, { name: '', count: 1 }]);
  });

  it('puts the agency with the most orders this month first', async () => {
    const { busiest } = (await setup().service.get(NOW)).agencies;
    expect(busiest.map((row) => row.name)).toEqual(['New', 'Old', 'Stopped']);
    expect(busiest[1]).toEqual({ id: 'a1', name: 'Old', orders: 13, ordersThisMonth: 0, customers: 5 });
  });

  it('starts days and months in India, and shows months without orders as zero', async () => {
    const { service, repository } = setup();
    const { byMonth } = (await service.get(NOW)).orders;
    const start = new Date('2026-12-31T18:30:00Z');
    expect(repository.orders).toHaveBeenCalledWith(start, start);
    expect(byMonth).toHaveLength(12);
    expect(byMonth[0]).toEqual({ month: '2026-02', orders: 0 });
    expect(byMonth.slice(-2)).toEqual([{ month: '2026-12', orders: 10 }, { month: '2027-01', orders: 0 }]);
  });

  it('measures the size like Atlas does, biggest collection first', async () => {
    const { database } = await setup().service.get(NOW);
    expect(database).toMatchObject({ usedBytes: 400, limitBytes: 512 * 1024 * 1024 });
    expect(database?.collections.map((row) => row.name)).toEqual(['orders', 'users']);
    expect((await setup({}, 0).service.get(NOW)).database?.limitBytes).toBeNull();
  });

  it('still gives the totals when the size cannot be read', async () => {
    const { service } = setup({ databaseSize: async () => Promise.reject(new Error('not authorized')) });
    const stats = await service.get(NOW);
    expect(stats.database).toBeNull();
    expect(stats.orders.total).toBe(15);
  });
});
