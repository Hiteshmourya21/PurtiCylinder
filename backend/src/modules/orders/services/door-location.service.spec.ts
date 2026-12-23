import { AtTheDoorService } from './at-the-door.service';
import { DoorLocationService } from './door-location.service';

const POINT = { lat: 28.6, lng: 77.2 };
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

function setup({ order = {}, customer = {}, deliveredAt = minutesAgo(1) }: { order?: object; customer?: object; deliveredAt?: Date } = {}) {
  const users = {
    findByIdScopedOrThrow: jest.fn(async () => ({ _id: 'c1', location: null, ...customer })),
    setOwnDestination: jest.fn(),
  };
  const events = {
    create: jest.fn(),
    listForOrder: jest.fn(async () => [{ type: 'delivered', createdAt: deliveredAt }]),
  };
  const orders = {
    findById: jest.fn(async () => ({ agency: 'a1', consumer: 'c1', deliveryAgent: 'd1', status: 'in-transit', ...order })),
  };
  const service = new DoorLocationService(
    new AtTheDoorService(orders as never, events as never),
    events as never,
    users as never,
  );
  return { users, events, save: () => service.save('a1', 'o1', 'd1', POINT) };
}

describe('DoorLocationService', () => {
  it('saves the place, and records who did it without the place itself', async () => {
    const { save, users, events } = setup();
    await save();
    expect(users.setOwnDestination).toHaveBeenCalledWith('c1', POINT);
    expect(events.create).toHaveBeenCalledWith({ agencyId: 'a1', orderId: 'o1', type: 'location_saved', actorId: 'd1' });
  });

  it('also works just after the delivery, but not later', async () => {
    await expect(setup({ order: { status: 'delivered' } }).save()).resolves.toEqual({ saved: true });
    await expect(
      setup({ order: { status: 'delivered' }, deliveredAt: minutesAgo(31) }).save(),
    ).rejects.toMatchObject({ response: { code: 'NOT_AT_CUSTOMER' } });
  });

  it.each([
    [{ order: { agency: 'a2' } }, 'ORDER_NOT_IN_AGENCY'],
    [{ order: { deliveryAgent: 'd2' } }, 'NOT_YOUR_ORDER'],
    [{ order: { status: 'pickedup' } }, 'NOT_AT_CUSTOMER'],
    [{ order: { status: 'completed' } }, 'NOT_AT_CUSTOMER'],
    [{ customer: { location: POINT } }, 'CUSTOMER_LOCATION_EXISTS'],
  ])('refuses %j', async (given, code) => {
    const { save, users } = setup(given);
    await expect(save()).rejects.toMatchObject({ response: { code } });
    expect(users.setOwnDestination).not.toHaveBeenCalled();
  });
});
