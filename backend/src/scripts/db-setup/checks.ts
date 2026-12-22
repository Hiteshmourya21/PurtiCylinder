import { isEmail } from 'class-validator';
import { dbId } from '../pii-migrate';

export type Env = Record<string, string | undefined>;

export const KEY_NAMES = [
  'PII_ENCRYPTION_KEYS',
  'PII_ENCRYPTION_ACTIVE_KEY_ID',
  'PII_BLIND_INDEX_KEY',
] as const;

/** What is wrong with it, or null. */
export const emailProblem = (email: string): string | null =>
  isEmail(email) ? null : 'That is not an email address.';

export function passwordProblem(password: string): string | null {
  if (password.length < 12) return 'Use at least 12 characters: this login can see every agency.';
  // bcrypt ignores everything after 72 bytes.
  if (Buffer.byteLength(password) > 72) return 'Use at most 72 characters.';
  return null;
}

/** The encryption keys from the first file that names the same database, so they always belong to it. */
export function keysFor(url: string, files: Env[]): Env | null {
  const file = files.find(
    (env) =>
      dbId(env.MONGO_URL) !== null && dbId(env.MONGO_URL) === dbId(url) && KEY_NAMES.every((k) => env[k]),
  );
  return file ? Object.fromEntries(KEY_NAMES.map((k) => [k, file[k]])) : null;
}
