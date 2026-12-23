import { createHash } from 'node:crypto';
import { PhotoStorageService } from './photo-storage.service';

const SETTINGS: Record<string, string> = {
  'cloudinary.cloudName': 'demo',
  'cloudinary.apiKey': 'key1',
  'cloudinary.apiSecret': 'secret1',
};
const make = (settings = SETTINGS) => new PhotoStorageService({ get: (key: string) => settings[key] } as never);
const sha1 = (text: string) => createHash('sha1').update(text).digest('hex');

describe('PhotoStorageService', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  const answer = (body: object, status = 200) =>
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));

  beforeEach(() => {
    fetchMock.mockReset();
    jest.useFakeTimers({ now: new Date('2026-12-23T00:00:00Z') });
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => fetchMock.mockRestore());

  it('is off until all three settings are there', () => {
    expect(make().isConfigured).toBe(true);
    expect(make({ ...SETTINGS, 'cloudinary.apiSecret': '' }).isConfigured).toBe(false);
  });

  it('uploads a private picture with a signature over the sorted values', async () => {
    answer({ bytes: 1234 });
    expect(await make().upload('p1', Buffer.from([1, 2, 3]))).toBe(1234);
    const [url, init] = fetchMock.mock.calls[0];
    const form = init!.body as FormData;
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    expect(form.get('type')).toBe('authenticated');
    expect(form.get('api_key')).toBe('key1');
    expect(form.get('signature')).toBe(
      sha1('public_id=delivery-photos/p1&timestamp=1797984000&type=authenticatedsecret1'),
    );
    expect((form.get('file') as File).size).toBe(3);
  });

  it('makes a link that ends, without the secret in it', () => {
    const link = new URL(make().linkUntil('p1', new Date('2026-12-23T01:00:00Z')));
    expect(link.pathname).toBe('/v1_1/demo/image/download');
    expect(link.searchParams.get('expires_at')).toBe('1797987600');
    expect(link.searchParams.get('signature')).toBe(
      sha1(
        'expires_at=1797987600&format=jpg&public_id=delivery-photos/p1&timestamp=1797984000&type=authenticatedsecret1',
      ),
    );
    expect(link.href).not.toContain('secret1');
  });

  it('removes several at once', async () => {
    answer({ deleted: {} });
    await make().remove(['p1', 'p2']);
    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.pathname).toBe('/v1_1/demo/resources/image/authenticated');
    expect(url.searchParams.getAll('public_ids[]')).toEqual(['delivery-photos/p1', 'delivery-photos/p2']);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'DELETE' });
  });

  it('reads the usage, and says nothing when the answer is unusable', async () => {
    answer({ storage: { usage: 5e9 }, credits: { usage: 6.2, limit: 25 } });
    expect(await make().usage()).toEqual({ storageBytes: 5e9, creditsUsed: 6.2, creditsLimit: 25 });
    answer({ plan: 'Free' });
    expect(await make().usage()).toBeNull();
    answer({}, 401);
    expect(await make().usage()).toBeNull();
  });

  it('gives one clear error when Cloudinary refuses or does not answer', async () => {
    answer({}, 420);
    await expect(make().upload('p1', Buffer.from([1]))).rejects.toMatchObject({
      response: { code: 'PHOTO_STORAGE_UNAVAILABLE' },
    });
    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    await expect(make().remove(['p1'])).rejects.toMatchObject({
      response: { code: 'PHOTO_STORAGE_UNAVAILABLE' },
    });
  });
});
