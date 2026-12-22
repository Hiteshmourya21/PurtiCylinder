import { PiiCipher } from '../../../common/crypto/pii-cipher';

// A deferred profile edit stores the manager's UpdateUserDto in
// `payload.dto` until (and after) an admin decides it, so a customer's new
// phone/address/location would otherwise sit here in plaintext (DPDP). Only
// those keys are encrypted: the rest of the payload keeps its BSON types
// (Dates, quantity maps) for replay.
const STRING_KEYS = ['phone', 'address', 'gstin'] as const;
type Payload = Record<string, unknown>;

function mapDto(payload: Payload, str: (v: any) => unknown, json: (v: unknown) => unknown): Payload {
  const dto = payload?.dto;
  if (!dto || typeof dto !== 'object') return payload;
  const out: Record<string, unknown> = { ...(dto as Record<string, unknown>) };
  for (const key of STRING_KEYS) if (out[key]) out[key] = str(out[key]);
  if (out.location) out.location = json(out.location);
  return { ...payload, dto: out };
}

export function encryptPayloadPii(payload: Payload, cipher: PiiCipher): Payload {
  return mapDto(
    payload,
    (v) => cipher.encrypt(v),
    (v) => cipher.encryptJson(v),
  );
}

export function decryptPayloadPii(payload: Payload, cipher: PiiCipher): Payload {
  return mapDto(
    payload,
    (v) => cipher.decrypt(v),
    (v) => cipher.decryptJson(v),
  );
}
