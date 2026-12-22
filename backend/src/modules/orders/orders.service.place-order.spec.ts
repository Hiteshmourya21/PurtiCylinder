import { OrdersService } from './orders.service';

function buildService(consumerOverrides: Record<string, any> = {}) {
  const createdOrder = { _id: 'order-1' };
  const ordersRepo = { create: jest.fn(async () => createdOrder) };
  const orderEvents = { create: jest.fn(async () => ({})) };
  const agenciesService = {
    assertWithinLimit: jest.fn(async () => undefined),
    findByIdOrThrow: jest.fn(async () => ({ config: { defaultCylinderPrices: { '14.2': 900 } } })),
  };
  const usersService = {
    findByIdScopedOrThrow: jest.fn(async () => ({ _id: 'consumer-1', area: null, ...consumerOverrides })),
    findByIdOrThrow: jest.fn(async () => ({ _id: 'consumer-1', cylinderPrices: {} })),
    listByAgency: jest.fn(async () => []),
  };
  const warehousesService = {
    getDefaultWarehouse: jest.fn(async () => ({ _id: 'warehouse-1' })),
    findByIdScopedOrThrow: jest.fn(async () => ({ _id: 'warehouse-1' })),
  };
  const notificationsService = { createMany: jest.fn(async () => {}) };

  const service = new OrdersService(
    ordersRepo as any,
    {} as any, // cylinderTransactions
    orderEvents as any,
    agenciesService as any,
    usersService as any,
    warehousesService as any,
    {} as any, // ledgerService
    notificationsService as any,
    {} as any, // agentSuggestionService
    {} as any, // attendanceService
    {} as any, // unitOfWork
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  return { service, ordersRepo, agenciesService };
}

describe('OrdersService.placeOrder — area snapshot', () => {
  it("snapshots the consumer's area onto the created order", async () => {
    const { service, ordersRepo } = buildService({ area: 'Sector 12' });
    await service.placeOrder('agency-1', 'consumer-1', { quantity: { '14.2': 1 } } as any);
    expect(ordersRepo.create).toHaveBeenCalledWith(expect.objectContaining({ area: 'Sector 12' }));
  });

  it('defaults to null when the customer has no area set', async () => {
    const { service, ordersRepo } = buildService({ area: null });
    await service.placeOrder('agency-1', 'consumer-1', { quantity: { '14.2': 1 } } as any);
    expect(ordersRepo.create).toHaveBeenCalledWith(expect.objectContaining({ area: null }));
  });

  it('creates nothing once the monthly order limit is reached', async () => {
    const { service, ordersRepo, agenciesService } = buildService();
    agenciesService.assertWithinLimit.mockRejectedValue(new Error('limit'));
    await expect(
      service.placeOrder('agency-1', 'consumer-1', { quantity: { '14.2': 1 } } as any),
    ).rejects.toThrow('limit');
    expect(ordersRepo.create).not.toHaveBeenCalled();
  });
});
