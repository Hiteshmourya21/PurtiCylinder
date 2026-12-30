import { NotificationType } from './schemas/notification.schema';
import { NotificationsService } from './notifications.service';

function setup(isSwitchedOff: () => Promise<boolean>) {
  const notifications = {
    create: jest.fn(async () => ({ _id: 'n1', type: 'general', title: 'Hello', message: 'There' })),
    findStaleIds: jest.fn(async () => []),
    deleteByIds: jest.fn(async () => {}),
    countUnread: jest.fn(async () => 3),
    listForRecipient: jest.fn(async () => ({ data: [], total: 0 })),
  };
  const realtime = { emitToUser: jest.fn() };
  const push = { sendToUser: jest.fn(async () => {}) };
  const service = new NotificationsService(
    notifications as never,
    realtime as never,
    push as never,
    { isSwitchedOff } as never,
  );
  jest.spyOn(service['logger'], 'warn').mockImplementation();
  const create = async () => {
    await service.create({
      agencyId: 'ag1',
      recipientId: 'u1',
      type: NotificationType.GENERAL,
      title: 'Hello',
      message: 'There',
    });
    await new Promise(setImmediate);
  };
  return { create, push, realtime, service, notifications };
}

describe('NotificationsService: push', () => {
  it('goes to the phone unless the plan has it off; the bell always gets it', async () => {
    const on = setup(async () => false);
    await on.create();
    expect(on.push.sendToUser).toHaveBeenCalledWith('u1', expect.objectContaining({ title: 'Hello' }));
    const off = setup(async () => true);
    await off.create();
    expect(off.push.sendToUser).not.toHaveBeenCalled();
    expect(off.realtime.emitToUser).toHaveBeenCalled();
  });

  it('never breaks the notification itself', async () => {
    await expect(setup(() => Promise.reject(new Error('no database'))).create()).resolves.toBeUndefined();
  });
});

describe('NotificationsService: requests that still wait', () => {
  it('leaves them out only when asked to', async () => {
    const { service, notifications } = setup(async () => false);
    const owner = { userId: 'u1' } as never;
    service.usePendingRequests(async () => ['completion:o1']);

    await service.getUnreadCount('u1');
    expect(notifications.countUnread).toHaveBeenLastCalledWith('u1', undefined);
    await service.getUnreadCount('u1', owner);
    expect(notifications.countUnread).toHaveBeenLastCalledWith('u1', ['completion:o1']);

    await service.listForUser('u1', {});
    expect(notifications.listForRecipient).toHaveBeenLastCalledWith(
      'u1',
      expect.objectContaining({ exceptRefs: undefined }),
    );
    await service.listForUser('u1', { exceptPendingFor: owner });
    expect(notifications.listForRecipient).toHaveBeenLastCalledWith(
      'u1',
      expect.objectContaining({ exceptRefs: ['completion:o1'] }),
    );
  });
});
