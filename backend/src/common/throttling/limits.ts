import { applyDecorators, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Throttle, ThrottlerOptions } from '@nestjs/throttler';
import { normalizeEmail, normalizePhone } from '../crypto/pii-cipher';

const MINUTE = 60_000;
const TARGET = Symbol('guess-target');

interface GuessRequest {
  ip: string;
  body?: { email?: unknown; phone?: unknown };
  params?: { id?: string };
}
type Target = (request: GuessRequest) => string;

/** The account someone tries to open, from their address. The address is part
 *  of it so that a stranger can't lock an owner out by guessing at their login. */
export const signInTarget: Target = ({ ip, body }) => {
  const text = (value: unknown) => (typeof value === 'string' ? value : null);
  const account = normalizePhone(text(body?.phone)) ?? normalizeEmail(text(body?.email)) ?? '';
  return `${ip}|${account}`;
};

const targetOf = (context: ExecutionContext): Target | undefined =>
  Reflect.getMetadata(TARGET, context.getHandler());

/** Counts per address, and per guessed thing. In memory: there is one backend instance. */
export const THROTTLERS: ThrottlerOptions[] = [
  { name: 'default', ttl: MINUTE, limit: 100 },
  {
    name: 'guesses',
    ttl: 15 * MINUTE,
    limit: 10,
    getTracker: (request, context) => targetOf(context)!(request as GuessRequest),
    skipIf: (context) => !targetOf(context),
  },
];

/** Ten tries in 15 minutes for one account, and 30 a minute from one address (an office shares one). */
export const LimitSignIn = () =>
  applyDecorators(SetMetadata(TARGET, signInTarget), Throttle({ default: { ttl: MINUTE, limit: 30 } }));

/** Ten tries in 15 minutes for one order, whoever tries. The code has only 10,000 values. */
export const LimitDeliveryOtp = () =>
  SetMetadata(TARGET, (({ params }) => `order ${params?.id}`) satisfies Target);

/** For a signed-in person typing their current password. */
export const LimitPasswordCheck = () => Throttle({ default: { ttl: 15 * MINUTE, limit: 10 } });

/** A copy of one's own data reads many records. */
export const LimitDataCopy = () => Throttle({ default: { ttl: 15 * MINUTE, limit: 10 } });
