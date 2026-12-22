import { Document, Schema } from 'mongoose';
import { getPiiCipher } from '../../../common/crypto/pii-cipher.holder';
import { PiiCipher, normalizeEmail } from '../../../common/crypto/pii-cipher';

// DPDP field-level encryption for the User collection, applied at the one
// boundary every user read/write passes through: Mongoose middleware on
// UserSchema. That covers the user repository *and* every `.populate()` of a
// user from other modules (orders, ledger, pickups, attendance, agencies),
// which a per-repository mapper would have to remember one by one.
//
// What it does NOT cover: raw aggregation `$lookup` into `users`. Those call
// decryptUserPii() explicitly (see order/analytics repositories). Names stay
// plaintext by decision (register D-2), so lookups that only project `name`
// need nothing.
//
// Lookups: email/phone can only be matched through emailHash/phoneHash (HMAC
// blind index). A filter on the raw field throws, so a regression fails
// loudly in dev instead of silently matching nothing.

const STRING_FIELDS = ['email', 'phone', 'address', 'gstin'] as const;
const JSON_FIELDS = ['location', 'currentLocation'] as const;
const PII_FIELDS: readonly string[] = [...STRING_FIELDS, ...JSON_FIELDS];
const HASH_OF: Record<string, { hash: string; kind: 'email' | 'phone' }> = {
  email: { hash: 'emailHash', kind: 'email' },
  phone: { hash: 'phoneHash', kind: 'phone' },
};

/** Decrypts a user-shaped object (lean or hydrated) in place and strips blind-index hashes. Safe on null, partial projections and plaintext. */
export function decryptUserPii<T>(user: T, cipher: PiiCipher = getPiiCipher()): T {
  if (!user || typeof user !== 'object') return user;
  const target: Record<string, unknown> = (user as any).$__ ? (user as any)._doc : (user as any);
  for (const f of STRING_FIELDS) if (f in target) target[f] = cipher.decrypt(target[f]);
  for (const f of JSON_FIELDS) if (f in target) target[f] = cipher.decryptJson(target[f]);
  delete target.emailHash;
  delete target.phoneHash;
  return user;
}

/** Encrypts the PII keys of a $set-like object in place, adding/clearing the matching hashes. */
function encryptSetLike(obj: Record<string, unknown>, cipher: PiiCipher): void {
  for (const key of Object.keys(obj)) {
    const root = key.split('.')[0];
    if (key !== root && PII_FIELDS.includes(root)) {
      throw new Error(
        `Partial update of encrypted user field "${key}" is not supported; set the whole "${root}" value`,
      );
    }
  }
  for (const f of STRING_FIELDS) {
    if (!(f in obj)) continue;
    let value = obj[f] as string | null | undefined;
    if (PiiCipher.isEncrypted(value)) continue; // already-encrypted (backfill passes its own hashes)
    if (f === 'email') value = normalizeEmail(value) ?? value;
    const hashSpec = HASH_OF[f];
    if (hashSpec) obj[hashSpec.hash] = cipher.blindIndex(hashSpec.kind, value);
    obj[f] = cipher.encrypt(value);
  }
  for (const f of JSON_FIELDS) {
    if (f in obj) obj[f] = cipher.encryptJson(obj[f]);
  }
}

export function encryptUpdate(update: unknown, cipher: PiiCipher): void {
  if (!update || typeof update !== 'object') return;
  if (Array.isArray(update)) {
    // Aggregation-pipeline updates can't be inspected safely.
    const touches = JSON.stringify(update);
    if (PII_FIELDS.some((f) => touches.includes(f))) {
      throw new Error('Pipeline-style updates touching encrypted user fields are not supported');
    }
    return;
  }
  const u = update as Record<string, any>;
  const topLevel: Record<string, unknown> = {};
  for (const key of Object.keys(u)) if (!key.startsWith('$')) topLevel[key] = u[key];
  if (Object.keys(topLevel).length > 0) {
    encryptSetLike(topLevel, cipher);
    Object.assign(u, topLevel);
  }
  if (u.$set) encryptSetLike(u.$set, cipher);
  if (u.$setOnInsert) encryptSetLike(u.$setOnInsert, cipher);
  if (u.$unset) {
    if ('email' in u.$unset) u.$unset.emailHash = '';
    if ('phone' in u.$unset) u.$unset.phoneHash = '';
  }
}

/** Throws if a query filter matches a raw encrypted field by value. `field: null` and `{ $ne: null }` / `{ $exists }` stay allowed. */
export function assertNoRawPiiFilter(filter: unknown): void {
  if (!filter || typeof filter !== 'object') return;
  for (const [key, value] of Object.entries(filter as Record<string, unknown>)) {
    if (key === '$or' || key === '$and' || key === '$nor') {
      if (Array.isArray(value)) value.forEach(assertNoRawPiiFilter);
      continue;
    }
    if (!PII_FIELDS.includes(key.split('.')[0])) continue;
    if (value === null) continue;
    if (
      typeof value === 'object' &&
      !(value instanceof RegExp) &&
      Object.entries(value as Record<string, unknown>).every(([op, v]) =>
        op === '$ne' || op === '$eq' ? v === null : op === '$exists',
      )
    ) {
      continue;
    }
    throw new Error(
      `User field "${key}" is encrypted and can't be queried by value. Use emailHash/phoneHash (PiiCipher.blindIndex) instead.`,
    );
  }
}

const FILTER_HOOKS = [
  'find',
  'findOne',
  'countDocuments',
  'findOneAndUpdate',
  'findOneAndDelete',
  'findOneAndReplace',
  'updateOne',
  'updateMany',
  'replaceOne',
  'deleteOne',
  'deleteMany',
] as const;
const UPDATE_HOOKS = ['findOneAndUpdate', 'updateOne', 'updateMany'] as const;
const READ_HOOKS = ['find', 'findOne', 'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace'] as const;

export function userPiiPlugin(schema: Schema): void {
  schema.pre(FILTER_HOOKS as any, function (this: any) {
    assertNoRawPiiFilter(this.getFilter());
  });

  schema.pre(UPDATE_HOOKS as any, function (this: any) {
    encryptUpdate(this.getUpdate(), getPiiCipher());
  });

  schema.pre('replaceOne', function (this: any) {
    const replacement = this.getUpdate();
    if (replacement) encryptSetLike(replacement, getPiiCipher());
  });

  schema.pre('save', function (this: Document) {
    const cipher = getPiiCipher();
    for (const f of STRING_FIELDS) {
      if (!this.isNew && !this.isModified(f)) continue;
      let value = this.get(f) as string | null | undefined;
      if (value === undefined || PiiCipher.isEncrypted(value)) continue;
      if (f === 'email') value = normalizeEmail(value) ?? value;
      const hashSpec = HASH_OF[f];
      if (hashSpec) this.set(hashSpec.hash, cipher.blindIndex(hashSpec.kind, value));
      this.set(f, cipher.encrypt(value));
    }
    for (const f of JSON_FIELDS) {
      if (!this.isNew && !this.isModified(f)) continue;
      const value = this.get(f);
      if (value === undefined || value === null || PiiCipher.isEncrypted(value)) continue;
      this.set(f, cipher.encryptJson(value));
    }
  });

  // After saving, put plaintext back on the in-memory document (without
  // marking it modified), so `create(...).toObject()` returns usable values.
  schema.post('save', function (doc: Document) {
    decryptUserPii(doc);
  });

  schema.post(READ_HOOKS as any, function (result: unknown) {
    if (!result) return;
    const cipher = getPiiCipher();
    if (Array.isArray(result)) result.forEach((doc) => decryptUserPii(doc, cipher));
    else decryptUserPii(result, cipher);
  });
}
