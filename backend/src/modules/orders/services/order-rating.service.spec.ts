import { OrderRatingService } from './order-rating.service';

function setup(order: object | null) {
  const orders = { findById: jest.fn(async () => order), update: jest.fn() };
  return { orders, service: new OrderRatingService(orders as never) };
}
const delivered = { _id: 'o1', agency: 'ag1', consumer: 'c1', status: 'delivered' };

describe('OrderRatingService.rate', () => {
  it('saves the stars and a trimmed note on the customer’s own delivered order', async () => {
    const { service, orders } = setup(delivered);
    await service.rate('ag1', 'o1', 'c1', 4, '  Polite ');
    expect(orders.update).toHaveBeenCalledWith('o1', {
      rating: { stars: 4, note: 'Polite', ratedAt: expect.any(Date) },
    });
  });

  it('keeps no empty note', async () => {
    expect(await setup(delivered).service.rate('ag1', 'o1', 'c1', 5, ' ')).toMatchObject({ note: null });
  });

  it.each([
    ['another customer', delivered, ['ag1', 'c2'], 'NOT_YOUR_ORDER'],
    ['another agency', delivered, ['ag2', 'c1'], 'ORDER_NOT_IN_AGENCY'],
    [
      'an order still on the way',
      { ...delivered, status: 'in-transit' },
      ['ag1', 'c1'],
      'ORDER_NOT_YET_DELIVERED',
    ],
    [
      'a part-delivered order',
      { ...delivered, status: 'partial-delivery' },
      ['ag1', 'c1'],
      'ORDER_NOT_YET_DELIVERED',
    ],
    ['a missing order', null, ['ag1', 'c1'], 'ORDER_NOT_FOUND'],
  ])('refuses %s', async (_name, order, [agency, customer], code) => {
    const { service, orders } = setup(order);
    await expect(service.rate(agency, 'o1', customer, 1)).rejects.toMatchObject({ response: { code } });
    expect(orders.update).not.toHaveBeenCalled();
  });
});
