import { randomBytes } from 'crypto';
import { PiiCipher } from '../../../common/crypto/pii-cipher';
import { decryptPayloadPii, encryptPayloadPii } from './pending-payload-pii';

const key = () => randomBytes(32).toString('base64');
const cipher = new PiiCipher({ keys: { k1: key() }, activeKeyId: 'k1', blindIndexKey: key() });

describe('pending manager action payload PII', () => {
  it('encrypts only phone/address/location in the dto and round-trips', () => {
    const payload = {
      id: 'u-1',
      dto: {
        name: 'Ramesh',
        phone: '9876543210',
        address: 'Lake Road',
        location: { lat: 1, lng: 2 },
        cylinderPrices: { '14.2': 950 },
      },
    };
    const stored = encryptPayloadPii(payload, cipher) as any;
    expect(['phone', 'address', 'location'].every((k) => PiiCipher.isEncrypted(stored.dto[k]))).toBe(true);
    expect(stored.dto.cylinderPrices).toEqual({ '14.2': 950 });
    expect(payload.dto.phone).toBe('9876543210'); // caller's object untouched
    expect(decryptPayloadPii(stored, cipher)).toEqual(payload);
  });

  it('leaves payloads without a dto alone', () => {
    const payload = { orderId: 'o-1', windowStart: new Date() };
    expect(encryptPayloadPii(payload, cipher)).toBe(payload);
  });
});
