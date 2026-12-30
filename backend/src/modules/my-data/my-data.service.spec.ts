import { Role } from '../../common/enums/role.enum';
import { MyDataService } from './my-data.service';

function setup(role: Role) {
  const user = {
    _id: 'u1',
    name: 'Sunita',
    email: 'sunita@t.test',
    role,
    passwordHash: 'SECRET-HASH',
    sessionTokens: { web: 'SECRET-SESSION' },
    deviceTokens: ['SECRET-DEVICE'],
  };
  const order = {
    _id: 'o1',
    originQuantity: { '14.2': 1 },
    deliveryOtp: 'SECRET-OTP',
    consumer: { name: 'SECRET-CUSTOMER' },
    paymentHistory: [{ amount: 950, method: 'cash', collectedBy: 'SECRET-AGENT-ID' }],
  };
  const page = (data: object[]) => async () => ({ data, total: data.length });
  // 150 orders come in two pages.
  const orders = {
    listForUser: jest.fn(async (_agency: string, _user: object, { page: n }: { page: number }) => ({
      data: Array(n === 1 ? 100 : 50).fill(order),
      total: 150,
    })),
  };
  const users = { findByIdScopedOrThrow: jest.fn(async () => user) };
  const service = new MyDataService(
    ...([
      users,
      { findByIdOrThrow: async () => ({ name: 'Purti Gas' }) },
      orders,
      { getCustomerStatement: async () => ({ entries: [{ amount: 950, createdBy: 'SECRET-ADMIN-ID' }] }) },
      { listForCustomer: page([]) },
      { listForUser: page([]) },
      { listHandovers: async () => [] },
      { listForAgency: page([]) },
      { listForUser: page([{ title: 'New order', message: 'About SECRET-CUSTOMER' }]) },
      { list: page([]) },
    ] as unknown as ConstructorParameters<typeof MyDataService>),
  );
  return { users, orders, get: () => service.collect({ userId: 'u1', agencyId: 'ag1', role } as never) };
}

describe('MyDataService', () => {
  it('gives a customer all their orders and khata, only from their own agency', async () => {
    const { users, get } = setup(Role.CONSUMER);
    const data = (await get()) as unknown as { orders: object[]; udhar: object[]; notifications: object[] };
    expect(users.findByIdScopedOrThrow).toHaveBeenCalledWith('u1', 'ag1');
    expect(data.orders).toHaveLength(150);
    expect(data.udhar).toHaveLength(1);
    expect(data.notifications[0]).toHaveProperty('message');
  });

  it.each([Role.DELIVERY_AGENT, Role.MANAGER, Role.ADMIN])(
    'never gives a %s secrets or somebody else’s details',
    async (role) => {
      const text = JSON.stringify(await setup(role).get());
      expect(text).toContain('sunita@t.test');
      expect(text).not.toContain('SECRET');
    },
  );

  it('keeps the OTP, tokens and staff ids out of a customer’s copy', async () => {
    const text = JSON.stringify(await setup(Role.CONSUMER).get());
    expect(text.replace('About SECRET-CUSTOMER', '')).not.toContain('SECRET');
  });
});
