import { randomBytes } from 'crypto';
import { PiiCipher } from '../../../common/crypto/pii-cipher';
import { assertNoRawPiiFilter, decryptUserPii, encryptUpdate } from './user-pii.plugin';

const cipher = new PiiCipher({
  keys: { k1: randomBytes(32).toString('base64') },
  activeKeyId: 'k1',
  blindIndexKey: randomBytes(32).toString('base64'),
});

describe('user PII plugin helpers', () => {
  it('encrypts top-level and $set fields, normalises email, and adds hashes', () => {
    const update: Record<string, any> = {
      name: 'Ramesh',
      email: ' Ram@Example.com ',
      $set: { phone: '98765 43210', location: { lat: 1, lng: 2 } },
    };
    encryptUpdate(update, cipher);
    expect(update.name).toBe('Ramesh');
    expect(PiiCipher.isEncrypted(update.email)).toBe(true);
    expect(cipher.decrypt(update.email)).toBe('ram@example.com');
    expect(update.emailHash).toBe(cipher.blindIndex('email', 'ram@example.com'));
    expect(update.$set.phoneHash).toBe(cipher.blindIndex('phone', '+919876543210'));
    expect(cipher.decryptJson(update.$set.location)).toEqual({ lat: 1, lng: 2 });
  });

  it('clears the hash when a field is set to null or unset', () => {
    const setNull: Record<string, any> = { phone: null };
    encryptUpdate(setNull, cipher);
    expect(setNull.phone).toBeNull();
    expect(setNull.phoneHash).toBeNull();

    const unset: Record<string, any> = { $unset: { phone: '' } };
    encryptUpdate(unset, cipher);
    expect(unset.$unset.phoneHash).toBe('');
  });

  it('rejects partial updates inside an encrypted object field', () => {
    expect(() => encryptUpdate({ $set: { 'currentLocation.lat': 1 } }, cipher)).toThrow(/Partial update/);
  });

  it('decrypts lean and partial user objects in place and strips hashes', () => {
    const lean: Record<string, any> = {
      name: 'Ramesh',
      phone: cipher.encrypt('9876543210'),
      currentLocation: cipher.encryptJson({ lat: 1, lng: 2, updatedAt: '2026-01-01' }),
      phoneHash: 'x',
    };
    decryptUserPii(lean, cipher);
    expect(lean).toEqual({
      name: 'Ramesh',
      phone: '9876543210',
      currentLocation: { lat: 1, lng: 2, updatedAt: '2026-01-01' },
    });
    expect(decryptUserPii(null, cipher)).toBeNull();
    expect(decryptUserPii({ name: 'only name' }, cipher)).toEqual({ name: 'only name' });
  });

  it('blocks filters on raw encrypted fields but allows null checks and hashes', () => {
    expect(() => assertNoRawPiiFilter({ email: 'a@b.com' })).toThrow(/encrypted/);
    expect(() => assertNoRawPiiFilter({ $or: [{ name: /ram/ }, { phone: /987/ }] })).toThrow(/encrypted/);
    expect(() => assertNoRawPiiFilter({ currentLocation: { $ne: null }, agency: 'a' })).not.toThrow();
    expect(() => assertNoRawPiiFilter({ phone: null })).not.toThrow();
    expect(() => assertNoRawPiiFilter({ emailHash: 'h' })).not.toThrow();
  });
});
