import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAgencyConfigDto } from './update-agency-config.dto';

const errorsFor = async (body: Record<string, unknown>) =>
  (
    await validate(plainToInstance(UpdateAgencyConfigDto, body), {
      whitelist: true,
      forbidNonWhitelisted: true,
    })
  ).map((error) => error.property);

describe('UpdateAgencyConfigDto UPI fields', () => {
  it.each(['agency@okhdfcbank', '9876543210@ybl', 'purti.gas-1_a@sbi'])('accepts %s', async (upiId) => {
    expect(await errorsFor({ upiId, upiPayeeName: 'Purti Gas' })).toEqual([]);
  });

  // An "&" would let a UPI ID add its own fields to the payment link.
  it.each(['', 'agency', 'a@b', 'name@bank&am=1', 'name @bank', 'name@bank.com', 'x@y@z'])(
    'refuses "%s"',
    async (upiId) => {
      expect(await errorsFor({ upiId })).toEqual(['upiId']);
    },
  );

  it('accepts null, to remove it', async () => {
    expect(await errorsFor({ upiId: null, upiPayeeName: null })).toEqual([]);
  });

  it('refuses a long payee name', async () => {
    expect(await errorsFor({ upiPayeeName: 'a'.repeat(51) })).toEqual(['upiPayeeName']);
  });
});
