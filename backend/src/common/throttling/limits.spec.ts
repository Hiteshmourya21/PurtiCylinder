import { Body, Controller, Get, INestApplication, Patch, Post } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import * as request from 'supertest';
import { AllExceptionsFilter } from '../filters/all-exceptions.filter';
import { AccountDeletionController } from '../../modules/account-deletion/account-deletion.controller';
import { AuthController } from '../../modules/auth/auth.controller';
import { OrdersController } from '../../modules/orders/orders.controller';
import { UsersController } from '../../modules/users/users.controller';
import { LimitDeliveryOtp, LimitSignIn, signInTarget, THROTTLERS } from './limits';

@Controller()
class TestController {
  @Post('login')
  @LimitSignIn()
  login(@Body() body: object) {
    return body;
  }
  @Patch('orders/:id/deliver')
  @LimitDeliveryOtp()
  deliver() {
    return 'ok';
  }
  @Get('other')
  other() {
    return 'ok';
  }
}

describe('sign-in limits', () => {
  let app: INestApplication;
  const post = (body: object) => request(app.getHttpServer()).post('/login').send(body);
  const statuses = async (count: number, body: (i: number) => object) => {
    const found: number[] = [];
    for (let i = 0; i < count; i++) found.push((await post(body(i))).status);
    return found;
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot(THROTTLERS)],
      controllers: [TestController],
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterEach(() => app.close());

  it('stops the 11th try on one account, however it is written, and lets another account in', async () => {
    const spellings = ['a@x.com', ' A@X.com '];
    expect(await statuses(10, (i) => ({ email: spellings[i % 2] }))).toEqual(Array(10).fill(201));
    const refused = await post({ email: 'a@x.com' });
    expect(refused.status).toBe(429);
    expect(refused.body).toMatchObject({ success: false, code: 'TOO_MANY_REQUESTS' });
    expect((await post({ email: 'b@x.com' })).status).toBe(201);
  });

  it('stops one address that tries many accounts', async () => {
    const found = await statuses(31, (i) => ({ phone: String(9000000000 + i) }));
    expect(found.filter((status) => status === 201)).toHaveLength(30);
    expect(found[30]).toBe(429);
  });

  it('stops the 11th guess at one order’s OTP, and not the next order', async () => {
    const deliver = (id: string) => request(app.getHttpServer()).patch(`/orders/${id}/deliver`);
    for (let i = 0; i < 10; i++) await deliver('o1').expect(200);
    await deliver('o1').expect(429);
    await deliver('o2').expect(200);
  });

  it('leaves other routes on the general limit', async () => {
    for (let i = 0; i < 40; i++) await request(app.getHttpServer()).get('/other').expect(200);
  });

  it('treats one phone number the same in any format, and survives a strange body', () => {
    const track = (phone: unknown) => signInTarget({ ip: '1.1.1.1', body: { phone } });
    expect(track('+91 98765-43210')).toBe(track('9876543210'));
    expect(track({ $ne: null })).toBe('1.1.1.1|');
    expect(signInTarget({ ip: '1.1.1.1' })).toBe('1.1.1.1|');
  });
});

// The limits live in decorators, so a rename or a copy could silently drop one.
describe('routes that take a password', () => {
  const limitOf = (handler: object) => Reflect.getMetadata('THROTTLER:LIMITdefault', handler);
  it.each([
    ['login', AuthController.prototype.login, 30],
    ['register agency', AuthController.prototype.registerAgency, 10],
    ['change password', UsersController.prototype.changePassword, 10],
    ['delete account', AccountDeletionController.prototype.requestMine, 10],
  ])('%s has its own limit', (_name, handler, limit) => {
    expect(limitOf(handler)).toBe(limit);
  });

  it('login and delivery count guesses', () => {
    const counted = (handler: object) =>
      Reflect.getMetadataKeys(handler).some((key) => String(key) === 'Symbol(guess-target)');
    expect(counted(AuthController.prototype.login)).toBe(true);
    expect(counted(OrdersController.prototype.deliver)).toBe(true);
    expect(counted(AuthController.prototype.refresh)).toBe(false);
  });
});
