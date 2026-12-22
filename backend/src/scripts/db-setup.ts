// Guided setup of one database, the live one included. It asks before every step:
//   1. add a platform admin (the /utility login), or change one's password
//   2. turn off the logins whose passwords were once published in this repository
//   3. remove old indexes that make order lists slow
//   4. build the demo agency
//
//   npm run db:setup
//
// Nothing typed here is saved to a file. Passwords, keys and the URL are not shown.
import * as dns from 'node:dns';
import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import * as util from 'node:util';
import * as bcrypt from 'bcryptjs';
import mongoose, { Connection } from 'mongoose';
import { Role } from '../common/enums/role.enum';
import { buildPiiCipher, getPiiCipher, setPiiCipher } from '../common/crypto/pii-cipher.holder';
import { Counter, CounterSchema } from '../common/identifiers/counter.schema';
import { ENTITY_CODES, padSequence } from '../common/identifiers/id-format.util';
import { User, UserSchema } from '../modules/users/schemas/user.schema';
import { emailProblem, Env, KEY_NAMES, keysFor, passwordProblem } from './db-setup/checks';
import { dropOldIndexes, findOldIndexes } from './db-setup/old-indexes';
import { createPrompt, Prompt } from './db-setup/prompt';
import { buildDemo, demoExists, modelOf, printDemoLogins } from './demo-seed';
import { databaseName } from './demo-seed/target';
import { assertKeysMatch } from './pii-migrate';

/** `npm run seed` used to create these with passwords written in its code. */
const PUBLISHED_LOGINS = ['hitesh@cylinderkhata.internal', 'admin@demo-agency.test'];

const readEnv = (name: string): Env => {
  const file = path.resolve(__dirname, '../..', name);
  return existsSync(file) ? (util.parseEnv(readFileSync(file, 'utf8')) as Env) : {};
};

const usersOf = (db: Connection) => modelOf(db, User, UserSchema);
const byEmail = (email: string) => ({ emailHash: getPiiCipher().blindIndex('email', email) });

async function askUntilValid(
  ask: () => Promise<string>,
  problem: (value: string) => string | null,
): Promise<string> {
  for (;;) {
    const value = await ask();
    const wrong = problem(value);
    if (!wrong) return value;
    console.log(`  ${wrong}`);
  }
}

async function askNewPassword(prompt: Prompt): Promise<string> {
  for (;;) {
    const password = await askUntilValid(
      () => prompt.askSecret('  Password (not shown while you type): '),
      passwordProblem,
    );
    if ((await prompt.askSecret('  Same password again: ')) === password) return password;
    console.log('  The two passwords are different. Try again.');
  }
}

async function connect(prompt: Prompt): Promise<Connection> {
  const files = [readEnv('.env'), readEnv('.env.migrate')];
  const typed = await prompt.askSecret(
    'Paste the MongoDB URL (not shown), or press Enter for the one in backend/.env: ',
  );
  const url = typed || files[0].MONGO_URL?.trim() || '';
  if (!databaseName(url)) {
    throw new Error(
      'That URL has no database name. It must look like ...mongodb.net/purticylinder?retryWrites=true',
    );
  }

  let keys = keysFor(url, files);
  if (!keys) {
    console.log('\nThis database needs the encryption keys its backend uses (Render > Environment).');
    keys = {};
    for (const name of KEY_NAMES) keys[name] = (await prompt.askSecret(`  ${name}: `)).replace(/^'|'$/g, '');
  }
  const cipher = buildPiiCipher({
    keysJson: keys.PII_ENCRYPTION_KEYS,
    activeKeyId: keys.PII_ENCRYPTION_ACTIVE_KEY_ID,
    blindIndexKey: keys.PII_BLIND_INDEX_KEY,
  });
  setPiiCipher(cipher);

  // Same as seed.ts: some networks refuse the SRV lookup mongodb+srv:// needs.
  if (url.startsWith('mongodb+srv:')) dns.setServers(['8.8.8.8', '1.1.1.1']);
  const db = await mongoose
    .createConnection(url, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 20_000 })
    .asPromise();
  try {
    await checkDatabase(db, () => assertKeysMatch(db.db!, cipher));
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function checkDatabase(db: Connection, countEncrypted: () => Promise<number>): Promise<void> {
  const users = db.db!.collection('users');
  const [total, plain, agencies] = await Promise.all([
    users.countDocuments(),
    users.countDocuments({ email: { $not: /^enc:/ } }),
    db.db!.collection('agencies').countDocuments(),
  ]);
  if (plain > 0) {
    throw new Error(
      `${plain} users in this database are not encrypted yet. Run "npm run pii:migrate" first.`,
    );
  }
  console.log(`\nDatabase: ${db.name} on ${db.host} (${agencies} agencies, ${total} users)`);
  if (total === 0) {
    console.log('It is empty, so the keys could not be checked. They must be the ones on the backend host.');
  } else {
    await countEncrypted();
    console.log('The encryption keys are right.');
  }
}

async function setUpPlatformAdmin(db: Connection, prompt: Prompt): Promise<void> {
  const User = usersOf(db);
  const email = (await askUntilValid(() => prompt.ask('  Email: '), emailProblem)).toLowerCase();
  const existing = await User.findOne(byEmail(email)).lean<{ _id: string; role: Role }>();
  if (existing && existing.role !== Role.PLATFORM_ADMIN) {
    console.log('  That email already belongs to an agency login. Nothing was changed: use another email.');
    return;
  }
  if (existing) {
    if (!(await prompt.confirm('  That platform admin already exists. Set a new password?'))) return;
    const passwordHash = await bcrypt.hash(await askNewPassword(prompt), 10);
    await User.updateOne({ _id: existing._id }, { passwordHash, isActive: true });
    console.log('  Password changed.');
    return;
  }
  const name = (await prompt.ask('  Name (Enter for "Platform Admin"): ')) || 'Platform Admin';
  const passwordHash = await bcrypt.hash(await askNewPassword(prompt), 10);
  // Same numbering as IdGeneratorService.generatePlatformId.
  const counter = await modelOf(db, Counter, CounterSchema)
    .findOneAndUpdate(
      { _id: `global:${ENTITY_CODES.USER}` },
      { $inc: { seq: 1 } },
      { upsert: true, new: true },
    )
    .lean<{ seq: number }>();
  await User.create({
    _id: `${ENTITY_CODES.USER}-${padSequence(counter!.seq)}`,
    name,
    email,
    passwordHash,
    role: Role.PLATFORM_ADMIN,
    agency: null,
  });
  console.log('  Platform admin added.');
}

async function turnOffPublishedLogins(db: Connection, prompt: Prompt): Promise<void> {
  const User = usersOf(db);
  for (const email of PUBLISHED_LOGINS) {
    const user = await User.findOne({ ...byEmail(email), isActive: true }).lean<{
      _id: string;
      role: Role;
    }>();
    if (!user) continue;
    console.log(`\n${email} can sign in here. Its first password was published in the code on GitHub.`);
    if (user.role === Role.PLATFORM_ADMIN) {
      const others = await User.countDocuments({
        role: Role.PLATFORM_ADMIN,
        isActive: true,
        _id: { $ne: user._id },
      });
      if (others === 0) {
        console.log('It is the only platform admin, so it stays on. Run this again and add another one, or');
        console.log('enter this email there to give it a new password.');
        continue;
      }
    }
    if (await prompt.confirm('Turn this login off? Say no only if you changed its password.')) {
      await User.updateOne({ _id: user._id }, { isActive: false });
      console.log('  Turned off.');
    }
  }
}

async function removeOldIndexes(db: Connection, prompt: Prompt): Promise<void> {
  const old = await findOldIndexes(db.db!);
  if (old.length === 0) return;
  console.log(`\nThis database has ${old.length} old indexes that newer ones replaced. No data is in them.`);
  console.log('Say no while the backend that uses this database still runs an older version.');
  if (await prompt.confirm('Remove them? Order lists and the dashboard get faster.')) {
    await dropOldIndexes(db.db!, old);
    console.log('  Removed.');
  }
}

async function setUpDemo(db: Connection, prompt: Prompt): Promise<void> {
  const reset = await demoExists(db);
  if (reset && !(await prompt.confirm('  The demo agency is already there. Delete it and build it again?'))) {
    return;
  }
  const password = await askUntilValid(
    () => prompt.askSecret('  Password for all demo logins (Enter to make one up): '),
    (value) => (value && value.length < 8 ? 'Use at least 8 characters.' : null),
  );
  const phone = await askUntilValid(
    () => prompt.ask('  Your WhatsApp number for demo messages, 10 digits (Enter for none): '),
    (value) => (!value || /^[6-9]\d{9}$/.test(value) ? null : 'Enter 10 digits, without +91.'),
  );
  printDemoLogins(await buildDemo(db, { password, phone, reset }), Boolean(password));
}

async function main(): Promise<void> {
  const prompt = createPrompt();
  let db: Connection | undefined;
  try {
    db = await connect(prompt);
    if ((await prompt.ask(`Type the database name (${db.name}) to go on: `)) !== db.name) {
      throw new Error('The name did not match. Nothing was changed.');
    }
    if (await prompt.confirm('\nAdd a platform admin, or change one’s password?')) {
      await setUpPlatformAdmin(db, prompt);
    }
    await turnOffPublishedLogins(db, prompt);
    await removeOldIndexes(db, prompt);
    if (await prompt.confirm('\nBuild the demo agency (80 made-up customers, 60 days of orders)?')) {
      await setUpDemo(db, prompt);
    }
    console.log('\nFinished.');
  } finally {
    prompt.close();
    await db?.close();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    // Driver errors can embed the connection string.
    console.error(`\nStopped: ${error.message.replace(/mongodb(\+srv)?:\/\/\S+/g, '<database url>')}`);
    process.exitCode = 1;
  });
}
