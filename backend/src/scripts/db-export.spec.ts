import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { mongo } from 'mongoose';
import { agencyFilter, exportDatabase } from './db-export';

describe('agencyFilter', () => {
  it('takes only the chosen agency, and never one whose id starts the same', () => {
    expect(agencyFilter('orders', 'ag1')).toEqual({ agency: 'ag1' });
    expect(agencyFilter('agencies', 'ag1')).toEqual({ _id: 'ag1' });
    const { $gte, $lt } = agencyFilter('counters', 'ag1')._id as { $gte: string; $lt: string };
    const isIn = (id: string) => id >= $gte && id < $lt;
    expect(['ag1:o', 'ag1:u', 'ag10:o', 'ag1-x:o', 'global:u'].filter(isIn)).toEqual(['ag1:o', 'ag1:u']);
    expect(agencyFilter('orders', null)).toEqual({});
  });
});

describe('exportDatabase', () => {
  it('writes each document so that it reads back the same, and skips empty collections', async () => {
    const order = {
      _id: 'o1',
      at: new Date('2026-12-22T10:00:00Z'),
      quantity: { '14.2': 1 },
      note: 'आज\nकल',
    };
    const cursor = (rows: object[]) => ({
      hasNext: async () => rows.length > 0,
      async *[Symbol.asyncIterator]() {
        yield* rows;
      },
    });
    const db = {
      listCollections: () => ({
        toArray: async () => [{ name: 'system.views' }, { name: 'orders' }, { name: 'shifts' }],
      }),
      collection: (name: string) => ({ find: () => cursor(name === 'orders' ? [order, order] : []) }),
    };
    const folder = mkdtempSync(path.join(tmpdir(), 'db-export-'));
    try {
      expect(await exportDatabase(db as never, null, folder)).toEqual([{ name: 'orders', count: 2 }]);
      expect(readdirSync(folder)).toEqual(['orders.jsonl']);
      const lines = readFileSync(path.join(folder, 'orders.jsonl'), 'utf8').trimEnd().split('\n');
      expect(lines).toHaveLength(2);
      expect(mongo.BSON.EJSON.parse(lines[0])).toEqual(order);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});
