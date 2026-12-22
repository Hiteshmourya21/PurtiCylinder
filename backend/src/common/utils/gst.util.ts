import { applyDecorators } from '@nestjs/common';
import { ValidateBy } from 'class-validator';

/** GST state codes. The first two digits of a GSTIN are its state. */
export const GST_STATE_CODES = [
  ...Array.from({ length: 38 }, (_, i) => String(i + 1).padStart(2, '0')).filter(
    (c) => c !== '25' && c !== '28',
  ),
  '97',
];

const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Format, state and check digit, so a mistyped number never reaches an invoice. */
export function isValidGstin(value: unknown): value is string {
  if (typeof value !== 'string' || !GSTIN_PATTERN.test(value)) return false;
  if (!GST_STATE_CODES.includes(value.slice(0, 2))) return false;
  const sum = [...value.slice(0, 14)].reduce((total, char, i) => {
    const product = DIGITS.indexOf(char) * (i % 2 === 0 ? 1 : 2);
    return total + Math.floor(product / 36) + (product % 36);
  }, 0);
  return value[14] === DIGITS[(36 - (sum % 36)) % 36];
}

export function IsGstin() {
  return applyDecorators(
    ValidateBy({
      name: 'isGstin',
      validator: { validate: isValidGstin, defaultMessage: () => 'gstin is not a valid GST number' },
    }),
  );
}
