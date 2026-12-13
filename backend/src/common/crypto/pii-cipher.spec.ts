import { randomBytes } from 'crypto';
import { PiiCipher, looksLikeEmail, looksLikePhone, normalizePhone } from './pii-cipher';
import { buildPiiCipher } from './pii-cipher.holder';

const key = () => randomBytes(32).toString('base64');

describe('PiiCipher', () => {
  const k1 = key();
  const blind = key();
  const cipher = new PiiCipher({ keys: { k1 }, activeKeyId: 'k1', blindIndexKey: blind });

  it('round-trips a string and randomises ciphertext', () => {
    const a = cipher.encrypt('9876543210');
    const b = cipher.encrypt('9876543210');
    expect(a).toMatch(/^enc:v1:k1:/);
    expect(a).not.toBe(b);
    expect(cipher.decrypt(a)).toBe('9876543210');
  });

  it('passes null, empty and already-encrypted values through encrypt()', () => {
    expect(cipher.encrypt(null)).toBeNull();
    expect(cipher.encrypt(undefined)).toBeUndefined();
    expect(cipher.encrypt('')).toBe('');
    const once = cipher.encrypt('a@b.com');
    expect(cipher.encrypt(once)).toBe(once);
  });

  it('returns legacy plaintext unchanged from decrypt()', () => {
    expect(cipher.decrypt('plain old value')).toBe('plain old value');
    expect(cipher.decryptJson({ lat: 1, lng: 2 })).toEqual({ lat: 1, lng: 2 });
  });

  it('round-trips JSON values such as locations', () => {
    const enc = cipher.encryptJson({ lat: 28.61, lng: 77.2 });
    expect(PiiCipher.isEncrypted(enc)).toBe(true);
    expect(cipher.decryptJson(enc)).toEqual({ lat: 28.61, lng: 77.2 });
    expect(cipher.encryptJson(null)).toBeNull();
  });

  it('detects tampering', () => {
    const enc = cipher.encrypt('secret')!;
    const parts = enc.split(':');
    const ct = Buffer.from(parts[5], 'base64');
    ct[0] ^= 0xff;
    parts[5] = ct.toString('base64');
    expect(() => cipher.decrypt(parts.join(':'))).toThrow();
  });

  it('supports key rotation: old ciphertext still decrypts, new writes use the active key', () => {
    const oldCt = cipher.encrypt('rotate me')!;
    const rotated = new PiiCipher({ keys: { k1, k2: key() }, activeKeyId: 'k2', blindIndexKey: blind });
    expect(rotated.decrypt(oldCt)).toBe('rotate me');
    expect(rotated.encrypt('new')).toMatch(/^enc:v1:k2:/);
  });

  it('fails on an unknown key id', () => {
    const other = new PiiCipher({ keys: { k9: key() }, activeKeyId: 'k9', blindIndexKey: blind });
    expect(() => other.decrypt(cipher.encrypt('x'))).toThrow(/unknown key id "k1"/);
  });

  it('blind index normalises phone and email formats', () => {
    const h = cipher.blindIndex('phone', '9876543210');
    expect(cipher.blindIndex('phone', '+91 98765-43210')).toBe(h);
    expect(cipher.blindIndex('phone', '098765 43210')).toBe(h);
    expect(cipher.blindIndex('email', ' Ram@Example.COM ')).toBe(
      cipher.blindIndex('email', 'ram@example.com'),
    );
    expect(cipher.blindIndex('email', 'ram@example.com')).not.toBe(
      cipher.blindIndex('phone', 'ram@example.com'),
    );
    expect(cipher.blindIndex('phone', null)).toBeNull();
  });

  it('rejects bad configuration', () => {
    expect(
      () => new PiiCipher({ keys: { k1: 'c2hvcnQ=' }, activeKeyId: 'k1', blindIndexKey: blind }),
    ).toThrow(/32 bytes/);
    expect(() => new PiiCipher({ keys: { k1 }, activeKeyId: 'k2', blindIndexKey: blind })).toThrow(
      /not in the key ring/,
    );
    expect(() => buildPiiCipher({})).toThrow(/keys are missing/);
    expect(() => buildPiiCipher({ keysJson: '{bad', activeKeyId: 'k1', blindIndexKey: blind })).toThrow(
      /not valid JSON/,
    );
  });
});

describe('search helpers', () => {
  it('normalizes Indian phone numbers', () => {
    expect(normalizePhone('98765 43210')).toBe('+919876543210');
    expect(normalizePhone('+1 415 555 0100')).toBe('+14155550100');
  });

  it('classifies search terms', () => {
    expect(looksLikePhone('98765 43210')).toBe(true);
    expect(looksLikePhone('98765')).toBe(false);
    expect(looksLikePhone('Ramesh')).toBe(false);
    expect(looksLikeEmail('ram@example.com')).toBe(true);
    expect(looksLikeEmail('ram')).toBe(false);
  });
});
