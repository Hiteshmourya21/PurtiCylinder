import { PublicOffersService } from './public-offers.service';

const plan = (over: object) => ({
  _id: 'p1',
  slug: 's',
  isActive: true,
  isDefault: false,
  isPublic: true,
  name: 'Growth',
  price: 15000,
  billingPeriod: 'one-time',
  maintenancePrice: 3000,
  limits: { maxWarehouses: 5 },
  features: { udharManagement: true },
  ...over,
});

function setup(plans: object[], addOns: object[]) {
  return new PublicOffersService(
    { findAll: async () => plans } as never,
    { findAll: async () => addOns } as never,
  ).list();
}

describe('PublicOffersService', () => {
  it('shows only what is marked for the website, cheapest plan first', async () => {
    const { plans, addOns } = await setup(
      [
        plan({}),
        plan({ name: 'Deal for one agency', isPublic: false }),
        plan({ name: 'Older plan', isPublic: undefined }),
        plan({ name: 'Free', price: 0 }),
      ],
      [
        { name: 'A', price: 1, isPublic: true },
        { name: 'B', price: 2 },
      ],
    );
    expect(plans.map((p) => p.name)).toEqual(['Free', 'Growth']);
    expect(addOns.map((a) => a.name)).toEqual(['A']);
  });

  it('sends no internal fields', async () => {
    const { plans } = await setup([plan({})], []);
    expect(Object.keys(plans[0]).sort()).toEqual([
      'billingPeriod',
      'features',
      'limits',
      'maintenancePrice',
      'name',
      'price',
    ]);
  });
});
