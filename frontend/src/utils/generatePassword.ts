// Ambiguous characters (I, O, 0, 1, l) excluded — this is a temp password an
// admin reads aloud or copies to a new delivery agent/customer, not a
// machine-to-machine secret, so avoiding lookalikes matters more than
// squeezing out extra entropy. Sent over HTTPS and bcrypt-hashed immediately
// on the backend, same as any admin-typed password.
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%^&*";

function pick(charset: string): string {
  return charset[crypto.getRandomValues(new Uint32Array(1))[0] % charset.length];
}

export function generatePassword(length = 12): string {
  const all = UPPER + LOWER + DIGITS + SYMBOLS;
  const required = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  const rest = Array.from({ length: Math.max(length - required.length, 0) }, () => pick(all));
  return [...required, ...rest].sort(() => Math.random() - 0.5).join("");
}

/** For a WhatsApp message: no symbols, because WhatsApp turns some of them into bold or italic text. */
export function generateSimplePassword(length = 8): string {
  return Array.from({ length }, () => pick(UPPER + LOWER + DIGITS)).join("");
}
