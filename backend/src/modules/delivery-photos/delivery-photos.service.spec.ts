import { DeliveryPhotosService } from './delivery-photos.service';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]);
const agent = { userId: 'd1', role: 'delivery_agent', agencyId: 'a1' } as never;
const customer = { userId: 'c1', role: 'consumer', agencyId: 'a1' } as never;

function setup({ existing = 0, isAtTheDoor = true, isConfigured = true, due = [] as string[][] } = {}) {
  const calls: string[] = [];
  const photos = {
    createHidden: jest.fn(async (_photo: { removeAt: Date }) => void calls.push('record')),
    markUploaded: jest.fn(async () => void calls.push('visible')),
    listForOrder: jest.fn(async () =>
      Array.from({ length: existing }, (_, i) => ({ _id: `p${i}`, createdAt: new Date() })),
    ),
    hideForCustomer: jest.fn(async () => 1),
    hideOlderThan: jest.fn(async (_date: Date) => 2),
    listDueForRemoval: jest.fn(async () => due.shift() ?? []),
    deleteMany: jest.fn(),
    totals: jest.fn(async () => ({ count: 2, bytes: 10 })),
    countDueForRemoval: jest.fn(async () => 0),
  };
  const storage = {
    isConfigured,
    upload: jest.fn(async () => (calls.push('upload'), 99)),
    remove: jest.fn(),
    linkUntil: jest.fn((id: string) => `link-${id}`),
    usage: jest.fn(async () => null),
  };
  const orders = { getDetailForUser: jest.fn() };
  const atTheDoor = { check: jest.fn(async () => ({ customerId: 'c1', isAtTheDoor })) };
  const service = new DeliveryPhotosService(
    photos as never,
    storage as never,
    orders as never,
    atTheDoor as never,
  );
  return { service, calls, photos, storage, orders, atTheDoor };
}
const code = (code: string) => ({ response: { code } });

describe('DeliveryPhotosService', () => {
  it('records the photo before the upload, and shows it after', async () => {
    const { service, calls, photos } = setup();
    await service.add('o1', agent, JPEG);
    expect(calls).toEqual(['record', 'upload', 'visible']);
    expect(photos.createHidden).toHaveBeenCalledWith(
      expect.objectContaining({ agencyId: 'a1', orderId: 'o1', customerId: 'c1', agentId: 'd1' }),
    );
    expect(photos.createHidden.mock.calls[0][0].removeAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('leaves a failed upload hidden, for the removal to pick up', async () => {
    const { service, photos, storage } = setup();
    storage.upload.mockRejectedValueOnce(new Error('down'));
    await expect(service.add('o1', agent, JPEG)).rejects.toThrow('down');
    expect(photos.markUploaded).not.toHaveBeenCalled();
  });

  it.each([
    [{ isConfigured: false }, JPEG, 'PHOTOS_NOT_AVAILABLE'],
    [{}, undefined, 'PHOTO_INVALID'],
    [{}, Buffer.from('<svg onload=x>'), 'PHOTO_INVALID'],
    [{ isAtTheDoor: false }, JPEG, 'PHOTO_TOO_LATE'],
    [{ existing: 3 }, JPEG, 'PHOTO_LIMIT_REACHED'],
  ])('refuses %j', async (given, file, expected) => {
    const { service, storage } = setup(given);
    await expect(service.add('o1', agent, file)).rejects.toMatchObject(code(expected));
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('gives links only to someone who may open the order', async () => {
    const { service, orders, storage } = setup({ existing: 1 });
    expect(await service.listForOrder('o1', agent)).toMatchObject({
      canAdd: true,
      photos: [{ id: 'p0', url: 'link-p0' }],
    });
    expect(await service.listForOrder('o1', customer)).toMatchObject({ canAdd: false });
    storage.linkUntil.mockClear();
    orders.getDetailForUser.mockRejectedValueOnce(new Error('NOT_YOUR_ORDER'));
    await expect(service.listForOrder('o1', customer)).rejects.toThrow('NOT_YOUR_ORDER');
    expect(storage.linkUntil).not.toHaveBeenCalled();
  });

  it('removes in batches, and forgets a photo only once Cloudinary has deleted it', async () => {
    const { service, photos, storage } = setup({ due: [['p1', 'p2'], ['p3'], ['p4']] });
    storage.remove.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined);
    storage.remove.mockRejectedValueOnce(new Error('limit'));
    await service.removeHidden();
    expect(photos.deleteMany.mock.calls).toEqual([[['p1', 'p2']], [['p3']]]);
  });

  it('cleans up by age and starts the removal', async () => {
    const { service, photos } = setup({ due: [['p1']] });
    expect(await service.cleanUp(6, 'admin')).toEqual({ removed: 2 });
    const months = (Date.now() - photos.hideOlderThan.mock.calls[0][0].getTime()) / (30.4 * 86_400_000);
    expect(months).toBeGreaterThan(5.8);
    await service.removeHidden();
    expect(photos.deleteMany).toHaveBeenCalledWith(['p1']);
  });
});
