import * as bcrypt from 'bcryptjs';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

const hash = (password: string) => bcrypt.hashSync(password, 4);
const customer = (id: string, password: string) => ({
  _id: id,
  role: 'consumer',
  agency: `ag-${id}`,
  isActive: true,
  passwordHash: hash(password),
});

function build(customers: object[], byEmail: object | null = null) {
  const users = {
    findCustomersByPhoneWithPassword: jest.fn(async () => customers),
    findByEmailWithPassword: jest.fn(async () => byEmail),
  };
  const service = Object.create(AuthService.prototype);
  Object.assign(service, {
    usersService: users,
    agenciesService: { isSuspended: jest.fn(async () => false) },
    issueTokens: () => ({ accessToken: 'a', refreshToken: 'r' }),
  });
  return { service: service as AuthService, users };
}
const refused = { response: { code: 'AUTH_INVALID_CREDENTIALS' } };

describe('AuthService.login', () => {
  it('signs a customer in with phone and password, at the agency the password belongs to', async () => {
    const { service } = build([customer('c1', 'first-pass'), customer('c2', 'second-pass')]);
    const { user } = await service.login({ phone: '9876543210', password: 'second-pass' });
    expect(user._id).toBe('c2');
  });

  it('refuses a wrong password, an unknown phone, and two accounts with the same password', async () => {
    const wrong = build([customer('c1', 'first-pass')]).service;
    await expect(wrong.login({ phone: '9876543210', password: 'nope' })).rejects.toMatchObject(refused);
    await expect(build([]).service.login({ phone: '1', password: 'x' })).rejects.toMatchObject(refused);
    const twins = build([customer('c1', 'same'), customer('c2', 'same')]).service;
    await expect(twins.login({ phone: '9876543210', password: 'same' })).rejects.toMatchObject(refused);
  });

  it('still signs in by email, and refuses a login that was turned off', async () => {
    const { service, users } = build([], customer('c1', 'first-pass'));
    expect((await service.login({ email: 'a@x.com', password: 'first-pass' })).user._id).toBe('c1');
    expect(users.findCustomersByPhoneWithPassword).not.toHaveBeenCalled();
    const off = build([], { ...customer('c1', 'first-pass'), isActive: false }).service;
    await expect(off.login({ email: 'a@x.com', password: 'first-pass' })).rejects.toMatchObject(refused);
  });

  it('needs an email or a phone', async () => {
    const errors = (body: object) => validate(plainToInstance(LoginDto, body));
    expect(await errors({ password: 'x' })).toHaveLength(1);
    expect(await errors({ password: 'x', email: 'nope' })).toHaveLength(1);
    expect(await errors({ password: 'x', phone: '9876543210' })).toHaveLength(0);
    expect(await errors({ password: 'x', email: 'a@x.com' })).toHaveLength(0);
  });
});
