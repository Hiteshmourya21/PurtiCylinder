import { findOldIndexes } from './old-indexes';

const fakeDb = (collections: Record<string, string[]>) =>
  ({
    listCollections: ({ name }: { name: string }) => ({ hasNext: async () => name in collections }),
    collection: (name: string) => ({
      indexes: async () => collections[name].map((index) => ({ name: index })),
    }),
  }) as never;

describe('findOldIndexes', () => {
  it('finds the old ones only where all the new ones exist', async () => {
    const found = await findOldIndexes(
      fakeDb({
        notifications: ['_id_', 'agency_1', 'recipient_1', 'isRead_1', 'recipient_1_createdAt_-1'],
        orderevents: ['_id_', 'agency_1', 'order_1', 'agency_1_createdAt_-1'],
      }),
    );
    expect(found).toEqual([
      { collection: 'notifications', name: 'recipient_1' },
      { collection: 'notifications', name: 'isRead_1' },
    ]);
  });
});
