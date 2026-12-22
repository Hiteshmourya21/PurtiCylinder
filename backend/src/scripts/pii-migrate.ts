// Guided, re-runnable migration that encrypts the PII already stored in one
// database (DPDP, ROADMAP Phase 1.1). Reads MONGO_URL from backend/.env.migrate.
//
//   npm run pii:migrate              # check, back up, wait for deploy, encrypt, verify
//   npm run pii:migrate -- --check   # read-only: counts what is still plaintext
//   npm run pii:migrate -- --undo    # decrypt in place (before going back to old code)
//
// Uses the raw MongoDB driver on purpose, so the User schema plugin can't
// interfere. Never prints the URL, keys or personal data.
import * as dns from 'node:dns';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as util from 'node:util';
import { randomBytes } from 'node:crypto';
import { createInterface, Interface } from 'node:readline';
import mongoose from 'mongoose';
import { PiiCipher } from '../common/crypto/pii-cipher';
import { buildPiiCipher } from '../common/crypto/pii-cipher.holder';
import {
  decryptPayloadPii,
  encryptPayloadPii,
} from '../modules/manager-actions/repositories/pending-payload-pii';

// Same as seed.ts: some networks refuse the SRV lookup mongodb+srv:// needs.
dns.setServers(['8.8.8.8', '1.1.1.1']);

type Doc = Record<string, any>;
type Env = Record<string, string | undefined>;
interface Patch {
  $set: Doc;
  $unset?: Doc;
}
type Build = (doc: Doc, cipher: PiiCipher) => Patch | null;

const ENV_FILE = process.env.PII_MIGRATE_ENV ?? '.env.migrate';
const BACKUP_ROOT = process.env.PII_BACKUP_DIR ?? path.join(os.homedir(), 'cylinderkhata-db-backups');
const KEY_NAMES = ['PII_ENCRYPTION_KEYS', 'PII_ENCRYPTION_ACTIVE_KEY_ID', 'PII_BLIND_INDEX_KEY'] as const;
const STRINGS = ['email', 'phone', 'address'] as const;
const LOCATIONS = ['location', 'currentLocation'] as const;
const PUNCHES = ['clockInLocation', 'clockOutLocation'] as const;

const isEnc = (v: unknown): boolean => PiiCipher.isEncrypted(v);
const isPlain = (v: unknown): boolean => v !== null && v !== undefined && v !== '' && !isEnc(v);
const toPatch = ($set: Doc, $unset?: Doc): Patch | null =>
  Object.keys($set).length === 0 ? null : { $set, ...($unset ? { $unset } : {}) };

// ---------------------------------------------------------------- patches

const encryptUser: Build = (doc, cipher) => {
  const set: Doc = {};
  for (const f of STRINGS) {
    if (!isPlain(doc[f])) continue;
    const plain = f === 'email' ? String(doc[f]).trim().toLowerCase() : String(doc[f]);
    if (f !== 'address') set[`${f}Hash`] = cipher.blindIndex(f, plain);
    set[f] = cipher.encrypt(plain);
  }
  for (const f of LOCATIONS) if (isPlain(doc[f])) set[f] = cipher.encryptJson(doc[f]);
  return toPatch(set);
};

const decryptUser: Build = (doc, cipher) => {
  const set: Doc = {};
  for (const f of STRINGS) if (isEnc(doc[f])) set[f] = cipher.decrypt(doc[f]);
  for (const f of LOCATIONS) {
    if (!isEnc(doc[f])) continue;
    const value = cipher.decryptJson<Doc>(doc[f])!;
    if (value.updatedAt) value.updatedAt = new Date(value.updatedAt);
    set[f] = value;
  }
  return toPatch(set, { emailHash: '', phoneHash: '' });
};

function attendance(match: (v: unknown) => boolean, convert: (c: PiiCipher, v: unknown) => unknown): Build {
  return (doc, cipher) => {
    const set: Doc = {};
    for (const f of PUNCHES) if (match(doc[f])) set[f] = convert(cipher, doc[f]);
    const sessions: Doc[] = Array.isArray(doc.sessions) ? doc.sessions : [];
    if (sessions.some((s) => PUNCHES.some((f) => match(s?.[f])))) {
      set.sessions = sessions.map((s) => {
        const out = { ...s };
        for (const f of PUNCHES) if (match(out[f])) out[f] = convert(cipher, out[f]);
        return out;
      });
    }
    return toPatch(set);
  };
}

function pendingAction(match: (v: unknown) => boolean, convert: typeof encryptPayloadPii): Build {
  return (doc, cipher) => {
    const dto = doc.payload?.dto;
    if (!dto || ![dto.phone, dto.address, dto.location].some(match)) return null;
    return { $set: { payload: convert(doc.payload, cipher) } };
  };
}

export const TARGETS: { name: string; encrypt: Build; decrypt: Build }[] = [
  { name: 'users', encrypt: encryptUser, decrypt: decryptUser },
  {
    name: 'attendancerecords',
    encrypt: attendance(isPlain, (c, v) => c.encryptJson(v)),
    decrypt: attendance(isEnc, (c, v) => c.decryptJson(v)),
  },
  {
    name: 'pendingmanageractions',
    encrypt: pendingAction(isPlain, encryptPayloadPii),
    decrypt: pendingAction(isEnc, decryptPayloadPii),
  },
];

// ---------------------------------------------------------------- database

async function count(db: mongoose.mongo.Db, cipher: PiiCipher, mode: 'encrypt' | 'decrypt'): Promise<number> {
  let total = 0;
  for (const target of TARGETS) {
    let scanned = 0;
    let pending = 0;
    for await (const doc of db.collection(target.name).find({})) {
      scanned++;
      if (target[mode](doc, cipher)) pending++;
    }
    console.log(`  ${target.name}: ${scanned} records, ${pending} to ${mode}`);
    total += pending;
  }
  return total;
}

/** Writes each record only if its fields still hold the values we read, so a live edit is never overwritten. */
async function apply(db: mongoose.mongo.Db, cipher: PiiCipher, mode: 'encrypt' | 'decrypt'): Promise<void> {
  for (const target of TARGETS) {
    const collection = db.collection(target.name);
    let changed = 0;
    for (let pass = 1; pass <= 5; pass++) {
      let skipped = 0;
      for await (const doc of collection.find({})) {
        const patch = target[mode](doc, cipher);
        if (!patch) continue;
        if (mode === 'encrypt') assertRoundTrip(target, doc, patch, cipher);
        const filter: Doc = { _id: doc._id };
        for (const key of Object.keys(patch.$set)) if (key in doc) filter[key] = doc[key];
        const result = await collection.updateOne(filter, patch as mongoose.mongo.UpdateFilter<Doc>);
        if (result.matchedCount === 1) changed++;
        else skipped++;
      }
      if (skipped === 0) break;
      if (pass === 5)
        throw new Error(`${target.name}: ${skipped} records keep changing; run the script again`);
    }
    console.log(`  ${target.name}: ${mode}ed ${changed}`);
  }
}

/** Decrypts what is about to be written and compares it with the original, before anything is saved. */
function assertRoundTrip(target: (typeof TARGETS)[number], doc: Doc, patch: Patch, cipher: PiiCipher): void {
  const back = target.decrypt({ ...doc, ...patch.$set }, cipher)?.$set ?? {};
  for (const key of Object.keys(patch.$set)) {
    if (key.endsWith('Hash')) continue;
    const expected = key === 'email' ? String(doc.email).trim().toLowerCase() : doc[key];
    if (JSON.stringify(back[key]) !== JSON.stringify(expected)) {
      throw new Error(
        `Round-trip check failed on ${target.name} ${String(doc._id)}.${key}; nothing was written for it`,
      );
    }
  }
}

/** Every encrypted value must decrypt with these keys, and every hash must match its value. */
export async function assertKeysMatch(db: mongoose.mongo.Db, cipher: PiiCipher): Promise<number> {
  let checked = 0;
  for (const target of TARGETS) {
    const projection = target.name === 'users' ? { passwordHash: 0 } : {};
    for await (const doc of db.collection(target.name).find({}, { projection })) {
      let plain: Patch | null;
      try {
        plain = target.decrypt(doc, cipher);
      } catch {
        throw new Error(
          `${target.name} ${String(doc._id)} was encrypted with different keys. Use the keys your backend already uses.`,
        );
      }
      if (!plain) continue;
      checked++;
      if (target.name !== 'users') continue;
      for (const f of ['email', 'phone'] as const) {
        if (isEnc(doc[f]) && (doc[`${f}Hash`] ?? null) !== cipher.blindIndex(f, plain.$set[f])) {
          throw new Error(`users ${String(doc._id)}: ${f} lookup hash does not match PII_BLIND_INDEX_KEY`);
        }
      }
    }
  }
  return checked;
}

async function assertNoDuplicateEmails(db: mongoose.mongo.Db): Promise<void> {
  const seen = new Map<string, unknown>();
  for await (const u of db.collection('users').find({}, { projection: { email: 1 } })) {
    if (!isPlain(u.email)) continue;
    const key = String(u.email).trim().toLowerCase();
    if (seen.has(key)) {
      throw new Error(
        `Users ${String(seen.get(key))} and ${String(u._id)} have the same email. Fix that first.`,
      );
    }
    seen.set(key, u._id);
  }
}

/** Full copy of every collection as .bson files: the layout mongorestore reads. Re-read and counted before we trust it. */
async function backup(db: mongoose.mongo.Db): Promise<string> {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const root = path.join(BACKUP_ROOT, `${db.databaseName}-${stamp}`);
  const dir = path.join(root, db.databaseName);
  fs.mkdirSync(dir, { recursive: true });
  let records = 0;
  const collections = await db.listCollections({ type: 'collection' }).toArray();
  for (const { name } of collections) {
    if (name.startsWith('system.')) continue;
    const file = path.join(dir, `${encodeURIComponent(name)}.bson`);
    const fd = fs.openSync(file, 'w', 0o600);
    let written = 0;
    try {
      for await (const raw of db.collection(name).find({}, { raw: true })) {
        fs.writeSync(fd, raw as unknown as Buffer);
        written++;
      }
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    const data = fs.readFileSync(file);
    let offset = 0;
    let read = 0;
    while (offset < data.length) {
      const size = data.readInt32LE(offset);
      mongoose.mongo.BSON.deserialize(data.subarray(offset, offset + size));
      offset += size;
      read++;
    }
    if (read !== written) throw new Error(`Backup of ${name} is incomplete (${read} of ${written})`);
    records += written;
  }
  if (records === 0)
    throw new Error(`Database "${db.databaseName}" is empty. Is the name in MONGO_URL right?`);
  console.log(`  ${records} records from ${collections.length} collections saved and re-read`);
  return root;
}

// ---------------------------------------------------------------- setup

const readEnv = (file: string): Env =>
  fs.existsSync(file) ? (util as any).parseEnv(fs.readFileSync(file, 'utf8')) : {};

export function dbId(url: string | undefined): string | null {
  const m = /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)\/([^?]+)/.exec(url?.trim() ?? '');
  return m ? `${m[1].toLowerCase()}/${m[2]}` : null;
}

function loadConfig(): { url: string; cipher: PiiCipher } {
  const env = readEnv(ENV_FILE);
  const url = env.MONGO_URL?.trim();
  if (!url)
    throw new Error(
      `Paste your database URL after MONGO_URL= in backend/${ENV_FILE}, save it, and run again.`,
    );
  if (/<[^>]*>/.test(url))
    throw new Error('MONGO_URL still has a <placeholder> in it. Put the real password there.');
  if (!dbId(url)) {
    throw new Error(
      'MONGO_URL must include the database name, like ...mongodb.net/purticylinder?retryWrites=true',
    );
  }

  // Same database as backend/.env means the same keys, or the app couldn't
  // read what this script writes. Any other database gets its own new keys.
  const local = readEnv('.env');
  const sameDb = dbId(local.MONGO_URL) === dbId(url);
  if (!KEY_NAMES.some((k) => env[k])) {
    const source: Env =
      sameDb && KEY_NAMES.every((k) => local[k])
        ? local
        : {
            PII_ENCRYPTION_KEYS: JSON.stringify({ k1: randomBytes(32).toString('base64') }),
            PII_ENCRYPTION_ACTIVE_KEY_ID: 'k1',
            PII_BLIND_INDEX_KEY: randomBytes(32).toString('base64'),
          };
    const lines = KEY_NAMES.map((k) => `${k}='${source[k]}'`).join('\n');
    fs.appendFileSync(
      ENV_FILE,
      `\n# Added by pii:migrate. Back these up: lost keys mean unrecoverable data.\n${lines}\n`,
    );
    for (const k of KEY_NAMES) env[k] = source[k];
    console.log(
      source === local
        ? `Using the PII keys from backend/.env (same database). Copied to ${ENV_FILE}.`
        : `Created new PII keys for this database in ${ENV_FILE}.`,
    );
  } else if (sameDb && KEY_NAMES.some((k) => local[k] && local[k] !== env[k])) {
    throw new Error(`The PII keys in .env and ${ENV_FILE} differ, but both point at the same database.`);
  }
  const cipher = buildPiiCipher({
    keysJson: env.PII_ENCRYPTION_KEYS,
    activeKeyId: env.PII_ENCRYPTION_ACTIVE_KEY_ID,
    blindIndexKey: env.PII_BLIND_INDEX_KEY,
  });
  return { url, cipher };
}

let prompt: Interface | undefined;
let answers: AsyncIterator<string> | undefined;
async function ask(question: string): Promise<string> {
  prompt ??= createInterface({ input: process.stdin });
  answers ??= prompt[Symbol.asyncIterator]();
  process.stdout.write(question);
  const { value, done } = await answers.next();
  if (done) throw new Error('Stopped: no answer given.');
  return String(value).trim();
}

async function confirmDb(name: string, action: string): Promise<void> {
  if ((await ask(`Type the database name (${name}) to ${action}: `)) !== name) {
    throw new Error('Name did not match. Stopped, nothing was changed.');
  }
}

// The encrypted backend creates this index when it starts, so its absence
// proves the new code has never run against this database.
const newBackendSeen = async (db: mongoose.mongo.Db): Promise<boolean> =>
  (await db.collection('users').indexes()).some((i) => i.name === 'emailHash_1');

// ---------------------------------------------------------------- main

async function main(): Promise<void> {
  const mode = process.argv.includes('--undo')
    ? 'undo'
    : process.argv.includes('--check')
      ? 'check'
      : 'migrate';
  const { url, cipher } = loadConfig();
  await mongoose.connect(url, { autoIndex: false, serverSelectionTimeoutMS: 20_000 });
  const db = mongoose.connection.db!;
  console.log(`\nDatabase: ${db.databaseName}`);
  if ((await db.listCollections({ name: 'users' }).toArray()).length === 0) {
    throw new Error(`"${db.databaseName}" has no users collection. Check the database name in MONGO_URL.`);
  }

  console.log('\n[1] Checking (read-only)');
  await assertKeysMatch(db, cipher);
  if (mode !== 'undo') await assertNoDuplicateEmails(db);
  const todo = await count(db, cipher, mode === 'undo' ? 'decrypt' : 'encrypt');
  if (mode === 'check') return;
  if (todo === 0) {
    console.log('\nNothing to do.');
    return;
  }

  console.log('\n[2] Backing up the whole database');
  const dir = await backup(db);
  console.log(`  Saved to: ${dir}`);

  if (mode === 'undo') {
    console.log('\n[3] Undo: this puts personal data back in plain text.');
    await confirmDb(db.databaseName, 'decrypt it');
    await apply(db, cipher, 'decrypt');
    console.log('\nDone. Deploy the old backend now: users cannot log in on the encrypted one.');
    return;
  }

  console.log(`
[3] Deploy the new backend now
  a. Copy the three PII_ values from backend/${ENV_FILE} to your host (no outer single quotes)
     and to a password manager.
  b. Merge and push feature/pii-encryption, and wait until the host says it is live.
  You can also stop here (Ctrl+C) and run this script again later.`);
  for (;;) {
    await ask('Press Enter when the new backend is live: ');
    if (await newBackendSeen(db)) break;
    console.log(
      `  The new backend has not connected to "${db.databaseName}" yet. Check the host's logs and its MONGO_URL.`,
    );
  }

  console.log('\n[4] Encrypting');
  await confirmDb(db.databaseName, 'encrypt it');
  await apply(db, cipher, 'encrypt');
  // The old unique index is meaningless on randomised ciphertext;
  // uniqueness now lives on emailHash.
  const users = db.collection('users');
  if ((await users.indexes()).some((i) => i.name === 'email_1')) await users.dropIndex('email_1');

  console.log('\n[5] Verifying');
  if ((await count(db, cipher, 'encrypt')) !== 0)
    throw new Error('Some records are still plain text. Run this again.');
  console.log(`  ${await assertKeysMatch(db, cipher)} encrypted records decrypt correctly`);
  console.log(`
Done. Log in on the live app to confirm, then delete the backup: it holds unencrypted customer data.
  ${dir}`);
}

// Only when run as a script, so the spec can import the patch builders.
if (require.main === module) {
  main()
    .catch((error) => {
      // Driver errors can embed the connection string.
      const message = String((error as Error).message).replace(/mongodb(\+srv)?:\/\/\S+/g, '<database url>');
      console.error(`\nStopped: ${message}`);
      process.exitCode = 1;
    })
    .finally(async () => {
      prompt?.close();
      await mongoose.disconnect().catch(() => undefined);
    });
}
