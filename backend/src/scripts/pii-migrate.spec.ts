import { randomBytes } from 'crypto';
import { PiiCipher } from '../common/crypto/pii-cipher';
import { dbId, TARGETS } from './pii-migrate';

const key = () => randomBytes(32).toString('base64');
const cipher = new PiiCipher({ keys: { k1: key() }, activeKeyId: 'k1', blindIndexKey: key() });
const target = (name: string) => TARGETS.find((t) => t.name === name)!;
const now = new Date();
const loc = { lat: 28.6, lng: 77.2 };

const samples: Record<string, Record<string, any>[]> = {
  users: [
    {
      _id: 'u-1',
      name: 'Ramesh',
      email: 'ramesh@example.com',
      phone: '98765 43210',
      address: 'Lake Road',
      location: loc,
      currentLocation: { ...loc, updatedAt: now },
      udharBalanceCache: 5,
    },
    { _id: 'u-2', name: 'Minimal', email: 'two@example.com', location: null },
  ],
  attendancerecords: [
    {
      _id: 'a-1',
      sessions: [{ clockInAt: now, clockInLocation: loc, clockOutLocation: null }, { clockInAt: now }],
    },
    { _id: 'a-2', clockInAt: now, clockInLocation: loc, clockOutLocation: null },
  ],
  pendingmanageractions: [
    {
      _id: 'p-1',
      payload: { id: 'u-1', dto: { phone: '9111111111', location: loc, cylinderPrices: { '14.2': 950 } } },
    },
  ],
};

describe('pii-migrate patches', () => {
  for (const [name, docs] of Object.entries(samples)) {
    it(`${name}: encrypts, is idempotent, and undo gives back the exact original`, () => {
      for (const doc of docs) {
        const encrypted = { ...doc, ...target(name).encrypt(doc, cipher)!.$set };
        expect(JSON.stringify(encrypted)).not.toMatch(/example\.com|43210|9111111111|Lake Road|28\.6/);
        expect(target(name).encrypt(encrypted, cipher)).toBeNull();

        const undo = target(name).decrypt(encrypted, cipher)!;
        const restored: Record<string, any> = { ...encrypted, ...undo.$set };
        for (const field of Object.keys(undo.$unset ?? {})) delete restored[field];
        expect(restored).toEqual(doc);
        expect(target(name).decrypt(doc, cipher)).toBeNull();
      }
    });
  }

  it('skips records with no personal data', () => {
    expect(target('pendingmanageractions').encrypt({ payload: { orderId: 'o-1' } }, cipher)).toBeNull();
    expect(target('attendancerecords').encrypt({ sessions: [] }, cipher)).toBeNull();
  });

  it('identifies a database by host and name, and rejects a URL without a name', () => {
    expect(dbId('mongodb+srv://u:p@host.net/prod?w=majority')).toBe('host.net/prod');
    expect(dbId('mongodb+srv://other:x@HOST.net/prod')).toBe('host.net/prod');
    expect(dbId('mongodb+srv://u:p@host.net/?w=majority')).toBeNull();
    expect(dbId('')).toBeNull();
  });
});
