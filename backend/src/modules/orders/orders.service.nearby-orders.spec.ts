import { OrdersService } from './orders.service';

function build(features: string[]) {
  const order = (id: string, lat: number) => ({
    _id: id,
    deliveryOtp: '1234',
    consumer: { name: id, location: { lat, lng: 73.8 } },
  });
  // Oldest first: the far one was placed first.
  const placed = [order('far', 19.5), order('near', 18.51)];
  const ordersRepo = {
    findUnassigned: jest.fn(async (_agency: string, first: string, _limit: number) =>
      first === 'newest' ? [...placed].reverse() : placed,
    ),
  };
  const service = new OrdersService(
    ordersRepo as any,
    {} as any,
    {} as any,
    { hasFeature: jest.fn(async (_id: string, key: string) => features.includes(key)) } as any,
    // A location saved while the agency still had an add-on.
    { findByIdOrThrow: jest.fn(async () => ({ currentLocation: { lat: 18.5, lng: 73.8 } })) } as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );
  return { service, ordersRepo };
}

describe('OrdersService.getNearbyOrders', () => {
  it('lists the newest first, without distances, when the agency has no location add-on', async () => {
    const { service, ordersRepo } = build([]);
    const list: any[] = await service.getNearbyOrders('agency-1', 'agent-1');
    expect(ordersRepo.findUnassigned).toHaveBeenCalledWith('agency-1', 'newest', 50);
    expect(list.map((item) => [item.order._id, item.distanceKm])).toEqual([
      ['near', null],
      ['far', null],
    ]);
    expect(list[0].order.deliveryOtp).toBeUndefined();
  });

  it.each(['liveTracking', 'deliveryPro'])('lists the nearest first with %s', async (feature) => {
    const { service } = build([feature]);
    const list: any[] = await service.getNearbyOrders('agency-1', 'agent-1');
    expect(list.map((item) => item.order._id)).toEqual(['near', 'far']);
    expect(list[0].distanceKm).toBeLessThan(2);
    expect(list[0].order.deliveryOtp).toBeUndefined();
  });
});
