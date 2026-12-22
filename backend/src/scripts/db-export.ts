// Copies a database, or one agency, to files on this computer. It only reads.
//
//   npm run db:export
//
// One .jsonl file for each collection, in MongoDB's own Extended JSON, so
// `mongoimport` can read them back. Emails, phones, addresses and locations
// stay encrypted: the files are useless without the backend's PII_ keys.
import * as dns from 'node:dns';
import { createWriteStream, existsSync, mkdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import * as util from 'node:util';
import mongoose, { mongo } from 'mongoose';
import { createPrompt } from './db-setup/prompt';
import { databaseName } from './demo-seed/target';

const BACKEND = path.resolve(__dirname, '../..');
/** What a free Atlas cluster can hold. */
const FREE_LIMIT_MB = 512;

const inMb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

/** Which documents of a collection belong to the agency. Null: every document. */
export function agencyFilter(collection: string, agencyId: string | null): Record<string, unknown> {
  if (!agencyId) return {};
  if (collection === 'agencies') return { _id: agencyId };
  // Counters are named "<agency>:<kind>".
  if (collection === 'counters') return { _id: { $gte: `${agencyId}:`, $lt: `${agencyId};` } };
  return { agency: agencyId };
}

export async function exportDatabase(db: mongo.Db, agencyId: string | null, folder: string) {
  const written: { name: string; count: number }[] = [];
  const collections = await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray();
  for (const { name } of collections.sort((a, b) => a.name.localeCompare(b.name))) {
    if (name.startsWith('system.')) continue;
    const documents = db.collection(name).find(agencyFilter(name, agencyId));
    if (!(await documents.hasNext())) continue;
    let count = 0;
    async function* lines() {
      for await (const document of documents) {
        count += 1;
        yield `${mongo.BSON.EJSON.stringify(document, { relaxed: false })}\n`;
      }
    }
    // Only the person who runs this may read the files. An existing file is never replaced.
    await pipeline(
      Readable.from(lines()),
      createWriteStream(path.join(folder, `${name}.jsonl`), { mode: 0o600, flags: 'wx' }),
    );
    written.push({ name, count });
  }
  return written;
}

function urlFromEnvFile(): string {
  const file = path.join(BACKEND, '.env');
  return existsSync(file) ? (util.parseEnv(readFileSync(file, 'utf8')).MONGO_URL?.trim() ?? '') : '';
}

async function main(): Promise<void> {
  const prompt = createPrompt();
  let connection: mongoose.Connection | undefined;
  try {
    const typed = await prompt.askSecret(
      'Paste the MongoDB URL (not shown), or press Enter for the one in backend/.env: ',
    );
    const url = typed || urlFromEnvFile();
    if (!databaseName(url)) {
      throw new Error(
        'That URL has no database name. It must look like ...mongodb.net/purticylinder?retryWrites=true',
      );
    }
    // Same as db-setup.ts: some networks refuse the SRV lookup mongodb+srv:// needs.
    if (url.startsWith('mongodb+srv:')) dns.setServers(['8.8.8.8', '1.1.1.1']);
    connection = await mongoose
      .createConnection(url, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 20_000 })
      .asPromise();
    const db = connection.db!;

    const { dataSize, indexSize } = await db.stats();
    console.log(`\nDatabase: ${connection.name} on ${connection.host}`);
    console.log(
      `Size: ${inMb(dataSize + indexSize)} MB with indexes. A free Atlas cluster holds ${FREE_LIMIT_MB} MB for all its databases.`,
    );

    const agencies = await db
      .collection<{ _id: string; name: string }>('agencies')
      .find({}, { projection: { name: 1 } })
      .sort({ _id: 1 })
      .toArray();
    console.log('\nAgencies:');
    for (const agency of agencies) console.log(`  ${agency._id}  ${agency.name}`);
    const agencyId = (await prompt.ask('\nAgency id to export, or Enter for the whole database: ')) || null;
    if (agencyId && !agencies.some((agency) => agency._id === agencyId)) {
      throw new Error(`There is no agency "${agencyId}". Nothing was exported.`);
    }

    const time = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const folder = path.join(BACKEND, 'exports', [connection.name, agencyId, time].filter(Boolean).join('_'));
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const written = await exportDatabase(db, agencyId, folder);
    console.log('');
    for (const { name, count } of written) console.log(`  ${name}: ${count}`);
    console.log(`\nSaved in ${folder}`);
    console.log('Keep it somewhere safe, with a copy of the PII_ keys from the backend host.');
    console.log('Without those keys nobody can read the emails, phones and addresses again.');
  } finally {
    prompt.close();
    await connection?.close();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    // Driver errors can embed the connection string.
    console.error(`\nStopped: ${error.message.replace(/mongodb(\+srv)?:\/\/\S+/g, '<database url>')}`);
    process.exitCode = 1;
  });
}
