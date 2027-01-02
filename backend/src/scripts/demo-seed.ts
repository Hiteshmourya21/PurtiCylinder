// Builds a demo agency with 60 days of history, for showing the app to a
// customer. Reads MONGO_URL and the PII keys from backend/.env, like the app.
//
//   npm run demo:seed              # first time
//   npm run demo:seed -- --reset   # delete the demo agency and build it again, up to now
//
// Optional: DEMO_PASSWORD (otherwise one is made up and printed) and
// DEMO_PHONE (your own number, so WhatsApp buttons in a demo write to you).
//
// For the live database use `npm run db:setup`, which asks first.
//
// Runs without the Nest app on purpose: no emails, no alerts, no timers.
import { randomBytes } from 'node:crypto';
import * as dns from 'node:dns';
import { existsSync } from 'node:fs';
import * as path from 'node:path';
import * as bcrypt from 'bcryptjs';
import mongoose, { Connection, Schema } from 'mongoose';
import { buildPiiCipher, setPiiCipher } from '../common/crypto/pii-cipher.holder';
import { Counter, CounterSchema } from '../common/identifiers/counter.schema';
import { Agency, AgencySchema } from '../modules/agencies/schemas/agency.schema';
import { Expense, ExpenseSchema } from '../modules/expenses/schemas/expense.schema';
import { AgentHandover, AgentHandoverSchema } from '../modules/day-close/schemas/agent-handover.schema';
import { BusinessDay, BusinessDaySchema } from '../modules/day-close/schemas/business-day.schema';
import { LedgerEntry, LedgerEntrySchema } from '../modules/ledger/schemas/ledger-entry.schema';
import {
  CylinderTransaction,
  CylinderTransactionSchema,
} from '../modules/orders/schemas/cylinder-transaction.schema';
import { OrderEvent, OrderEventSchema } from '../modules/orders/schemas/order-event.schema';
import { Order, OrderSchema } from '../modules/orders/schemas/order.schema';
import { Plan, PlanSchema } from '../modules/plans/schemas/plan.schema';
import { User, UserSchema } from '../modules/users/schemas/user.schema';
import {
  FactoryMovement,
  FactoryMovementSchema,
} from '../modules/warehouses/schemas/factory-movement.schema';
import { FactoryStock, FactoryStockSchema } from '../modules/warehouses/schemas/factory-stock.schema';
import { Warehouse, WarehouseSchema } from '../modules/warehouses/schemas/warehouse.schema';
import { generateDemo } from './demo-seed/generate-demo';
import { assertDemoDatabase, databaseName } from './demo-seed/target';

const AGENCY_ID = 'demo-gas';
const AGENCY_NAME = 'CylinderKhata Demo Gas';
const EMAIL_DOMAIN = 'cylinderkhata-demo.test';
const OWNER_EMAIL = `owner@${EMAIL_DOMAIN}`;
// Managing Pro stays off: the seed makes no attendance, and an empty page sells nothing.
const PLAN_OVERRIDES = {
  limits: { maxWarehouses: 10, maxDeliveryAgents: 20, maxConsumers: 1000, maxOrdersPerMonth: 100000 },
  features: {
    multiWarehouse: true,
    udharManagement: true,
    analyticsExport: true,
    whiteLabel: true,
    pushNotifications: true,
    liveTracking: true,
    deliveryPro: true,
    intelligencePro: true,
  },
};

/** Indexes are the app's job, so a script never builds one. */
export const modelOf = (db: Connection, { name }: { name: string }, schema: Schema) =>
  db.models[name] ?? db.model(name, schema.clone().set('autoIndex', false));

/** Written straight to the collection, so the made-up dates stay. The schema still fills defaults. */
async function insert(db: Connection, type: { name: string }, schema: Schema, docs: object[]): Promise<void> {
  const Model = modelOf(db, type, schema);
  const rows = docs.map((doc) => new Model(doc).toObject({ minimize: false }));
  if (rows.length > 0) await Model.collection.insertMany(rows as never[]);
  console.log(`  ${Model.collection.name}: ${rows.length}`);
}

/** Only ever the agency this script made: its id, and its owner's email, must both match. */
async function deleteDemo(db: Connection): Promise<void> {
  const agency = await modelOf(db, Agency, AgencySchema).findById(AGENCY_ID).lean<Agency>();
  const owner = agency && (await modelOf(db, User, UserSchema).findById(agency.owner).lean<User>());
  if (agency && owner?.email !== OWNER_EMAIL) {
    throw new Error(`Agency "${AGENCY_ID}" was not made by this script. Nothing was deleted.`);
  }
  // The agency goes first, and seed() writes it last. So a run that stops half-way
  // always leaves no agency, and --reset can be run again.
  await modelOf(db, Agency, AgencySchema).deleteOne({ _id: AGENCY_ID });
  for (const { name } of await db.db!.listCollections({ type: 'collection' }).toArray()) {
    if (!name.startsWith('system.')) await db.db!.collection(name).deleteMany({ agency: AGENCY_ID });
  }
  await modelOf(db, Counter, CounterSchema).deleteMany({ _id: { $regex: `^${AGENCY_ID}:` } });
}

async function seed(db: Connection, password: string, phone?: string): Promise<void> {
  const demo = generateDemo({
    agencyId: AGENCY_ID,
    agencyName: AGENCY_NAME,
    emailDomain: EMAIL_DOMAIN,
    now: new Date(),
    phone,
  });
  const plan = await modelOf(db, Plan, PlanSchema).findOne({ isDefault: true }).lean<{ _id: string }>();
  const passwordHash = await bcrypt.hash(password, 10);

  // Through the model's own save, which encrypts phone, email, address and location.
  const UserModel = modelOf(db, User, UserSchema);
  await UserModel.create(demo.users.map((user) => ({ ...user, passwordHash })));
  console.log(`  users: ${demo.users.length}`);
  await Promise.all([
    insert(db, Warehouse, WarehouseSchema, demo.warehouses),
    insert(db, Order, OrderSchema, demo.orders),
    insert(db, OrderEvent, OrderEventSchema, demo.orderEvents),
    insert(db, CylinderTransaction, CylinderTransactionSchema, demo.cylinderTransactions),
    insert(db, FactoryMovement, FactoryMovementSchema, demo.factoryMovements),
    insert(db, FactoryStock, FactoryStockSchema, [demo.factoryStock]),
    insert(db, LedgerEntry, LedgerEntrySchema, demo.ledgerEntries),
    insert(db, AgentHandover, AgentHandoverSchema, demo.handovers),
    insert(db, Expense, ExpenseSchema, demo.expenses),
    insert(db, BusinessDay, BusinessDaySchema, demo.businessDays),
    insert(db, Counter, CounterSchema, demo.counters),
  ]);
  await insert(db, Agency, AgencySchema, [
    { ...demo.agency, plan: plan?._id ?? null, planOverrides: PLAN_OVERRIDES },
  ]);
}

export const demoExists = async (db: Connection): Promise<boolean> =>
  (await db.db!.collection('users').findOne({ agency: AGENCY_ID })) !== null;

export interface DemoOptions {
  /** Made up when empty. */
  password?: string;
  phone?: string;
  reset: boolean;
}

/** Returns the password every demo login has. */
export async function buildDemo(db: Connection, options: DemoOptions): Promise<string> {
  const password = options.password?.trim() || randomBytes(6).toString('hex');
  if (password.length < 8) throw new Error('The demo password needs at least 8 characters.');
  if (options.reset) {
    await deleteDemo(db);
    console.log(`Deleted the demo agency in ${db.name}.`);
  } else if (await demoExists(db)) {
    throw new Error('The demo agency is already there. Add "-- --reset" to build it again.');
  }
  console.log(`Building the demo agency in ${db.name}:`);
  await seed(db, password, options.phone?.trim() || undefined);
  return password;
}

export function printDemoLogins(password: string, chosen: boolean): void {
  console.log(`\nDone. Everyone has the password ${chosen ? 'you chose' : password}`);
  console.log(`  Owner:    ${OWNER_EMAIL}`);
  console.log(`  Agent:    agent1@${EMAIL_DOMAIN}   (1 to 4)`);
  console.log(`  Customer: customer1@${EMAIL_DOMAIN}   (1 to 80; 61 to 80 are businesses)`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const unknown = args.find((arg) => arg !== '--reset');
  if (unknown) throw new Error(`Unknown option ${unknown}. The only one is --reset.`);

  // Variables that are already set win over the file.
  const envFile = path.resolve(__dirname, '../../.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const url = process.env.MONGO_URL?.trim();
  assertDemoDatabase(databaseName(url));
  setPiiCipher(
    buildPiiCipher({
      keysJson: process.env.PII_ENCRYPTION_KEYS,
      activeKeyId: process.env.PII_ENCRYPTION_ACTIVE_KEY_ID,
      blindIndexKey: process.env.PII_BLIND_INDEX_KEY,
    }),
  );
  // Same as seed.ts: some networks refuse the SRV lookup mongodb+srv:// needs.
  if (url!.startsWith('mongodb+srv:')) dns.setServers(['8.8.8.8', '1.1.1.1']);
  const db = await mongoose.createConnection(url!, { autoIndex: false, autoCreate: false }).asPromise();
  try {
    const password = await buildDemo(db, {
      password: process.env.DEMO_PASSWORD,
      phone: process.env.DEMO_PHONE,
      reset: args.includes('--reset'),
    });
    printDemoLogins(password, Boolean(process.env.DEMO_PASSWORD?.trim()));
  } finally {
    await db.close();
  }
}

if (require.main === module) {
  main().catch((err: Error) => {
    console.error(`Demo seed stopped: ${err.message}`);
    process.exitCode = 1;
  });
}
