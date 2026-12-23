import { JwtService } from '@nestjs/jwt';
import { LocationLinksService } from './location-links.service';

const SECRET = 'access-secret';
const OWNER = { role: 'admin', userId: 'u1' } as never;

function setup({ suspended = false, needsApproval = false }: { suspended?: boolean; needsApproval?: boolean } = {}) {
  const customer: Record<string, unknown> = { _id: 'c1', agency: 'a1', role: 'consumer', location: null };
  const users = {
    assertManagerAllowed: jest.fn(),
    managerActionRequiresApproval: jest.fn(async () => needsApproval),
    findByIdScopedOrThrow: jest.fn(async () => customer),
    findByIdOrThrow: jest.fn(async () => customer),
    setOwnDestination: jest.fn(async (_id: string, location: object) => {
      customer.location = location;
    }),
  };
  const agencies = { isSuspended: async () => suspended, findByIdOrThrow: async () => ({ name: 'Sharma Gas' }) };
  const jwt = new JwtService({});
  const service = new LocationLinksService(users as never, agencies as never, jwt, { getOrThrow: () => SECRET } as never);
  return { service, customer, users, jwt };
}
const INVALID = { response: { code: 'LOCATION_LINK_INVALID' } };

describe('LocationLinksService', () => {
  it('shows only who is asking, and saves the place once', async () => {
    const { service, users } = setup();
    const { token } = await service.create('a1', 'c1', OWNER);
    await expect(service.open(token)).resolves.toEqual({ agencyName: 'Sharma Gas' });
    await service.save(token, { lat: 28.6, lng: 77.2 });
    expect(users.setOwnDestination).toHaveBeenCalledWith('c1', { lat: 28.6, lng: 77.2 });
    await expect(service.save(token, { lat: 1, lng: 1 })).rejects.toMatchObject(INVALID);
  });

  it('does not put the saved place in the link', async () => {
    const { service, customer, jwt } = setup();
    customer.location = { lat: 28.6139, lng: 77.209 };
    const { token } = await service.create('a1', 'c1', OWNER);
    expect(JSON.stringify(jwt.decode(token))).not.toContain('28.6');
  });

  it('is no sign-in token, and a sign-in token is no link', async () => {
    const { service, jwt } = setup();
    const { token } = await service.create('a1', 'c1', OWNER);
    await expect(jwt.verifyAsync(token, { secret: SECRET })).rejects.toThrow();
    const signIn = await jwt.signAsync({ sub: 'c1' }, { secret: SECRET });
    await expect(service.open(signIn)).rejects.toMatchObject(INVALID);
    await expect(service.open('nonsense')).rejects.toMatchObject(INVALID);
  });

  it('stops for a deleted customer, a suspended agency, and a manager who needs approval', async () => {
    const { service, customer } = setup();
    const { token } = await service.create('a1', 'c1', OWNER);
    customer.deletedAt = new Date();
    await expect(service.open(token)).rejects.toMatchObject(INVALID);

    const other = setup({ suspended: true }).service;
    await expect(other.open((await other.create('a1', 'c1', OWNER)).token)).rejects.toMatchObject(INVALID);

    await expect(setup({ needsApproval: true }).service.create('a1', 'c1', OWNER)).rejects.toMatchObject({
      response: { code: 'MANAGER_PERMISSION_DENIED' },
    });
  });
});
