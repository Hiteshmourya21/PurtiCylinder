import { UsersService } from './users.service';

function build(user: object) {
  const repo = {
    findById: jest.fn(async () => ({ _id: 'c1', agency: 'ag1', role: 'consumer', isActive: true, ...user })),
    setPasswordHash: jest.fn(),
  };
  return { repo, service: new UsersService(repo as any, {} as any, {} as any, {} as any, {} as any) };
}

describe('UsersService.setCustomerPassword', () => {
  it('stores a hash, never the password', async () => {
    const { repo, service } = build({});
    await service.setCustomerPassword('ag1', 'c1', 'new-password');
    expect(repo.setPasswordHash).toHaveBeenCalledWith('c1', expect.stringMatching(/^\$2/));
  });

  it.each([
    [{ agency: 'ag2' }, 'USER_NOT_IN_AGENCY'],
    [{ role: 'admin' }, 'NOT_A_CUSTOMER'],
    [{ role: 'delivery_agent' }, 'NOT_A_CUSTOMER'],
    [{ isActive: false }, 'CUSTOMER_INACTIVE'],
    [{ deletedAt: new Date() }, 'CUSTOMER_INACTIVE'],
  ])('refuses %o', async (user, code) => {
    const { repo, service } = build(user);
    await expect(service.setCustomerPassword('ag1', 'c1', 'new-password')).rejects.toMatchObject({
      response: { code },
    });
    expect(repo.setPasswordHash).not.toHaveBeenCalled();
  });
});
