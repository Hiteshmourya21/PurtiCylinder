import { mongo } from 'mongoose';

// Taken out of the schemas with V2-40, but MongoDB keeps an index until
// somebody removes it, and picks some of these over the better new ones.
const OLD_INDEXES: Record<string, { names: string[]; needs: string[] }> = {
  orders: {
    names: ['agency_1', 'consumer_1', 'deliveryAgent_1'],
    needs: [
      'agency_1_createdAt_-1',
      'agency_1_status_1_createdAt_-1',
      'agency_1_consumer_1_createdAt_-1',
      'agency_1_deliveryAgent_1_createdAt_-1',
    ],
  },
  orderevents: { names: ['agency_1'], needs: ['agency_1_createdAt_-1', 'agency_1_actor_1_createdAt_-1'] },
  attendancerecords: {
    names: ['agency_1', 'user_1', 'date_1'],
    needs: ['agency_1_date_-1', 'agency_1_user_1_date_-1'],
  },
  notifications: { names: ['recipient_1', 'isRead_1'], needs: ['recipient_1_createdAt_-1'] },
};

export interface OldIndex {
  collection: string;
  name: string;
}

/** Only where the new indexes are already there: the backend builds them when it starts. */
export async function findOldIndexes(db: mongo.Db): Promise<OldIndex[]> {
  const found: OldIndex[] = [];
  for (const [collection, { names, needs }] of Object.entries(OLD_INDEXES)) {
    const exists = await db.listCollections({ name: collection }, { nameOnly: true }).hasNext();
    if (!exists) continue;
    const present = new Set((await db.collection(collection).indexes()).map((index) => index.name));
    if (!needs.every((name) => present.has(name))) continue;
    found.push(...names.filter((name) => present.has(name)).map((name) => ({ collection, name })));
  }
  return found;
}

export async function dropOldIndexes(db: mongo.Db, indexes: OldIndex[]): Promise<void> {
  for (const { collection, name } of indexes) await db.collection(collection).dropIndex(name);
}
