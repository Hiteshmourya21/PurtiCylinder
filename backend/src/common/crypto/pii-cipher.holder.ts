import { PiiCipher, PiiCipherOptions } from './pii-cipher';

// Mongoose schema plugins are attached at import time, outside Nest's DI
// container, so they can't inject the cipher. CryptoModule's factory sets it
// here during app bootstrap, which runs before any query is issued. Anything
// that *can* inject should inject PiiCipher instead of calling this.
let instance: PiiCipher | null = null;

export function setPiiCipher(cipher: PiiCipher): void {
  instance = cipher;
}

export function getPiiCipher(): PiiCipher {
  if (!instance) {
    throw new Error(
      'PiiCipher not initialised: CryptoModule must be imported (AppModule) before any PII query',
    );
  }
  return instance;
}

/** Reads the PII key config from env-shaped input and fails loudly with a fix-it message. */
export function buildPiiCipher(raw: {
  keysJson?: string;
  activeKeyId?: string;
  blindIndexKey?: string;
}): PiiCipher {
  const help =
    'Set PII_ENCRYPTION_KEYS (JSON {"k1":"<base64 32 bytes>"}), PII_ENCRYPTION_ACTIVE_KEY_ID and PII_BLIND_INDEX_KEY. ' +
    "Generate a key with: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\". See manualSetup.md.";
  if (!raw.keysJson || !raw.activeKeyId || !raw.blindIndexKey) {
    throw new Error(`PII encryption keys are missing. ${help}`);
  }
  let keys: PiiCipherOptions['keys'];
  try {
    keys = JSON.parse(raw.keysJson);
  } catch {
    throw new Error(`PII_ENCRYPTION_KEYS is not valid JSON. ${help}`);
  }
  return new PiiCipher({ keys, activeKeyId: raw.activeKeyId, blindIndexKey: raw.blindIndexKey });
}
