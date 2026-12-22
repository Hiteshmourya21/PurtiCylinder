import { randomBytes } from 'node:crypto';

// Every login needs an email, but many customers have none. ".invalid" is
// reserved (RFC 2606), so mail to one of these can never reach anybody.
const SUFFIX = '.invalid';

export const placeholderEmail = (agencyId: string, phone: string, unique = false): string =>
  `${phone}${unique ? `-${randomBytes(4).toString('hex')}` : ''}@${agencyId}${SUFFIX}`;

export const isPlaceholderEmail = (email: string | null | undefined): boolean =>
  email?.endsWith(SUFFIX) ?? false;
