// One-time (and safely re-runnable) backfill: encrypts existing plaintext PII
// written before field-level encryption shipped (DPDP, ROADMAP Phase 1.1).
//
//   npm run pii:backfill -- --dry-run     # counts only, writes nothing
//   npm run pii:backfill                  # encrypt in place
//
// Uses the raw MongoDB driver on purpose, so the User schema plugin's
// "never filter on raw PII" guard can't interfere and every write is
// explicit. Idempotent: a value already starting with `enc:` is skipped,
// and hashes are recomputed only from plaintext. Uses the same env vars as
// the app (MONGO_URL, PII_*), so run it once per environment.
import * as dns from 'node:dns';
import mongoose from 'mongoose';
import { PiiCipher } from '../common/crypto/pii-cipher';
import { buildPiiCipher } from '../common/crypto/pii-cipher.holder';
import { encryptPayloadPii } from '../modules/manager-actions/repositories/pending-payload-pii';

// Same as seed.ts: some networks refuse the SRV lookup mongodb+srv:// needs.
dns.setServers(['8.8.8.8', '1.1.1.1']);

const BATCH = 200;
const USER_STRING_FIELDS = ['email', 'phone', 'address'] as const;
const USER_JSON_FIELDS = ['location', 'currentLocation'] as const;

function needsJson(value: unknown): boolean {
  return value !== null && value !== undefined && !PiiCipher.isEncrypted(value);
}

function userPatch(doc: Record<string, any>, cipher: PiiCipher): Record<string, unknown> | null {
  const set: Record<string, unknown> = {};
  for (const f of USER_STRING_FIELDS) {
    const v = doc[f];
    if (typeof v !== 'string' || v === '' || PiiCipher.isEncrypted(v)) continue;
    const plain = f === 'email' ? (v as string).trim().toLowerCase() : (v as string);
    if (f === 'email') set.emailHash = cipher.blindIndex('email', plain);
    if (f === 'phone') set.phoneHash = cipher.blindIndex('phone', plain);
    set[f] = cipher.encrypt(plain);
  }
  for (const f of USER_JSON_FIELDS) if (needsJson(doc[f])) set[f] = cipher.encryptJson(doc[f]);
  return Object.keys(set).length > 0 ? set : null;
}

function attendancePatch(doc: Record<string, any>, cipher: PiiCipher): Record<string, unknown> | null {
  const set: Record<string, unknown> = {};
  for (const f of ['clockInLocation', 'clockOutLocation'])
    if (needsJson(doc[f])) set[f] = cipher.encryptJson(doc[f]);
  if (Array.isArray(doc.sessions)) {
    const touched = doc.sessions.some(
      (s: any) => needsJson(s?.clockInLocation) || needsJson(s?.clockOutLocation),
    );
    if (touched) {
      set.sessions = doc.sessions.map((s: any) => ({
        ...s,
        clockInLocation: cipher.encryptJson(s?.clockInLocation ?? null),
        clockOutLocation: cipher.encryptJson(s?.clockOutLocation ?? null),
      }));
    }
  }
  return Object.keys(set).length > 0 ? set : null;
}

function pendingActionPatch(doc: Record<string, any>, cipher: PiiCipher): Record<string, unknown> | null {
  const dto = doc.payload?.dto;
  if (!dto || ![dto.phone, dto.address, dto.location].some((v) => v && !PiiCipher.isEncrypted(v)))
    return null;
  return { payload: encryptPayloadPii(doc.payload, cipher) };
}

async function backfill(
  collection: mongoose.mongo.Collection,
  build: (doc: Record<string, any>) => Record<string, unknown> | null,
  dryRun: boolean,
): Promise<{ scanned: number; changed: number }> {
  let scanned = 0;
  let changed = 0;
  let ops: mongoose.mongo.AnyBulkWriteOperation[] = [];
  for await (const doc of collection.find({})) {
    scanned++;
    const set = build(doc);
    if (!set) continue;
    changed++;
    ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: set } } });
    if (ops.length >= BATCH) {
      if (!dryRun) await collection.bulkWrite(ops, { ordered: false });
      ops = [];
    }
  }
  if (ops.length > 0 && !dryRun) await collection.bulkWrite(ops, { ordered: false });
  return { scanned, changed };
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const cipher = buildPiiCipher({
    keysJson: process.env.PII_ENCRYPTION_KEYS,
    activeKeyId: process.env.PII_ENCRYPTION_ACTIVE_KEY_ID,
    blindIndexKey: process.env.PII_BLIND_INDEX_KEY,
  });
  if (!process.env.MONGO_URL) throw new Error('MONGO_URL is not set');

  await mongoose.connect(process.env.MONGO_URL);
  const db = mongoose.connection.db!;
  console.log(`PII backfill on database "${db.databaseName}"${dryRun ? ' (DRY RUN, nothing written)' : ''}`);

  // Duplicate check first: two plaintext emails differing only by case
  // would collide on the new unique emailHash index.
  const users = db.collection('users');
  const seen = new Map<string, unknown>();
  for await (const u of users.find({}, { projection: { email: 1 } })) {
    if (typeof u.email !== 'string' || PiiCipher.isEncrypted(u.email)) continue;
    const key = (u.email as string).trim().toLowerCase();
    if (seen.has(key))
      throw new Error(
        `Duplicate email for users ${String(seen.get(key))} and ${String(u._id)}; fix before backfilling`,
      );
    seen.set(key, u._id);
  }

  const userResult = await backfill(users, (d) => userPatch(d, cipher), dryRun);
  console.log(
    `users: scanned ${userResult.scanned}, ${dryRun ? 'would encrypt' : 'encrypted'} ${userResult.changed}`,
  );

  const attendance = db.collection('attendancerecords');
  const attResult = await backfill(attendance, (d) => attendancePatch(d, cipher), dryRun);
  console.log(
    `attendancerecords: scanned ${attResult.scanned}, ${dryRun ? 'would encrypt' : 'encrypted'} ${attResult.changed}`,
  );

  const pending = await backfill(
    db.collection('pendingmanageractions'),
    (d) => pendingActionPatch(d, cipher),
    dryRun,
  );
  console.log(
    `pendingmanageractions: scanned ${pending.scanned}, ${dryRun ? 'would encrypt' : 'encrypted'} ${pending.changed}`,
  );

  // The old unique index on the plaintext email is meaningless on
  // randomised ciphertext; uniqueness now lives on emailHash.
  const indexes = await users.indexes();
  if (indexes.some((i) => i.name === 'email_1')) {
    if (dryRun) console.log('would drop index users.email_1');
    else {
      await users.dropIndex('email_1');
      console.log('dropped index users.email_1');
    }
  }

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(`PII backfill failed: ${(error as Error).message}`);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
