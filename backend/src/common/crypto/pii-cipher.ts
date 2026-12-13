import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'crypto';

// Field-level encryption for personal data (India DPDP Act). Pure and
// framework-free on purpose: the Mongoose user plugin, repositories, the
// backfill script and unit tests all use the same instance shape.
//
// Ciphertext format: `enc:v1:<keyId>:<iv>:<tag>:<ciphertext>` (base64 parts,
// AES-256-GCM). The `enc:` prefix makes encrypt() idempotent and lets one
// read path accept both ciphertext and not-yet-backfilled plaintext.
// Carrying the keyId allows key rotation: new writes use the active key, old
// ciphertext still decrypts with whichever ring key it names.

const PREFIX = 'enc:v1:';
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;

export type BlindIndexKind = 'email' | 'phone';

export interface PiiCipherOptions {
  /** keyId -> 32-byte key, base64 encoded. */
  keys: Record<string, string>;
  activeKeyId: string;
  /** base64, at least 32 bytes. Separate from the encryption keys and never rotated casually: it would change every hash. */
  blindIndexKey: string;
}

export class PiiCipher {
  private readonly keys = new Map<string, Buffer>();
  private readonly activeKeyId: string;
  private readonly blindIndexKey: Buffer;

  constructor(options: PiiCipherOptions) {
    for (const [keyId, b64] of Object.entries(options.keys ?? {})) {
      if (!/^[A-Za-z0-9_-]+$/.test(keyId)) throw new Error(`PII key id "${keyId}" must be alphanumeric`);
      const key = Buffer.from(b64, 'base64');
      if (key.length !== 32)
        throw new Error(`PII key "${keyId}" must be 32 bytes (base64), got ${key.length}`);
      this.keys.set(keyId, key);
    }
    if (!this.keys.has(options.activeKeyId)) {
      throw new Error(`PII active key id "${options.activeKeyId}" is not in the key ring`);
    }
    this.activeKeyId = options.activeKeyId;
    this.blindIndexKey = Buffer.from(options.blindIndexKey ?? '', 'base64');
    if (this.blindIndexKey.length < 32)
      throw new Error('PII blind index key must be at least 32 bytes (base64)');
  }

  static isEncrypted(value: unknown): value is string {
    return typeof value === 'string' && value.startsWith(PREFIX);
  }

  /** Encrypts a string. null/undefined/'' pass through; already-encrypted values are returned unchanged. */
  encrypt<T extends string | null | undefined>(value: T): T {
    if (value === null || value === undefined || value === '' || PiiCipher.isEncrypted(value)) return value;
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.keys.get(this.activeKeyId)!, iv);
    const ct = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${this.activeKeyId}:${iv.toString('base64')}:${tag.toString('base64')}:${ct.toString('base64')}` as T;
  }

  /** Decrypts a value produced by encrypt(). Plaintext (legacy, pre-backfill) passes through unchanged. Throws on tampering or an unknown key. */
  decrypt<T>(value: T): T {
    if (!PiiCipher.isEncrypted(value)) return value;
    const [keyId, ivB64, tagB64, ctB64] = value.slice(PREFIX.length).split(':');
    const key = this.keys.get(keyId);
    if (!key) throw new Error(`PII ciphertext uses unknown key id "${keyId}"`);
    const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const pt = Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]);
    return pt.toString('utf8') as T;
  }

  /** For object-valued fields such as `{ lat, lng }`: JSON, then encrypt. null passes through; an existing ciphertext string is kept. */
  encryptJson(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    if (PiiCipher.isEncrypted(value)) return value;
    return this.encrypt(JSON.stringify(value));
  }

  /** Inverse of encryptJson. Legacy plaintext objects pass through unchanged. */
  decryptJson<T = unknown>(value: unknown): T | null {
    if (value === null || value === undefined) return null;
    if (!PiiCipher.isEncrypted(value)) return value as T;
    return JSON.parse(this.decrypt(value)) as T;
  }

  /** Deterministic keyed hash for exact-match lookup and uniqueness on encrypted fields. Returns null for empty input. */
  blindIndex(kind: BlindIndexKind, value: string | null | undefined): string | null {
    const normalized = kind === 'email' ? normalizeEmail(value) : normalizePhone(value);
    if (!normalized) return null;
    return createHmac('sha256', this.blindIndexKey).update(`${kind}:${normalized}`).digest('base64url');
  }
}

export function normalizeEmail(value: string | null | undefined): string | null {
  const v = value?.trim().toLowerCase();
  return v ? v : null;
}

/** Indian-default E.164: "98765 43210", "+91-98765-43210", "098765 43210" all give "+919876543210". */
export function normalizePhone(value: string | null | undefined): string | null {
  if (!value) return null;
  let digits = value.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return `+${digits}`;
}

/** True when a free-text search term is plausibly a full phone number (so a blind-index lookup is worth trying). */
export function looksLikePhone(term: string): boolean {
  return /^[\d\s()+-]+$/.test(term.trim()) && term.replace(/\D/g, '').length >= 10;
}

export function looksLikeEmail(term: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(term.trim());
}
