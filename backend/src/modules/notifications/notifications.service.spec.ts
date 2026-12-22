import { NotificationType } from './schemas/notification.schema';
import { NotificationsService } from './notifications.service';

function setup(isSwitchedOff: () => Promise<boolean>) {
  const notifications = {
    create: jest.fn(async () => ({ _id: 'n1', type: 'general', title: 'Hello', message: 'There' })),
    findStaleIds: jest.fn(async () => []),
    deleteByIds: jest.fn(async () => {}),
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
  return { create, push, realtime };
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
