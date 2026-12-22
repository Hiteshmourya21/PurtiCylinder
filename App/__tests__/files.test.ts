import { NativeModules, ToastAndroid } from 'react-native';
import { handleBridgeMessage } from '../src/bridge/nativeBridge';
import { APP_USER_AGENT } from '../src/config/appConfig';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  actual.NativeModules.Files = { save: jest.fn(), share: jest.fn() };
  return actual;
});

const { Files } = NativeModules;
const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
const send = async (message: object) => {
  handleBridgeMessage(
    JSON.stringify({
      type: 'FILE',
      name: 'a.csv',
      mimeType: 'text/csv',
      base64: 'YQ==',
      ...message,
    }),
  );
  await new Promise(resolve => setImmediate(() => resolve(null)));
};

beforeEach(() => {
  toast.mockClear();
  Files.save.mockReset().mockResolvedValue(true);
  Files.share.mockReset().mockResolvedValue(null);
});

test('saves to Downloads and says so', async () => {
  await send({ action: 'save' });
  expect(Files.save).toHaveBeenCalledWith('a.csv', 'text/csv', 'YQ==');
  expect(toast.mock.calls[0][0]).toContain('Saved in Downloads');
});

test('says nothing when an old Android opened the share sheet instead', async () => {
  Files.save.mockResolvedValue(false);
  await send({ action: 'save' });
  expect(toast).not.toHaveBeenCalled();
});

test('shares', async () => {
  await send({ action: 'share', name: 'bill.png', mimeType: 'image/png' });
  expect(Files.share).toHaveBeenCalledWith('bill.png', 'image/png', 'YQ==');
  expect(Files.save).not.toHaveBeenCalled();
});

test('a failure is told', async () => {
  Files.save.mockRejectedValue(new Error('disk full'));
  await send({ action: 'save' });
  expect(toast.mock.calls[0][0]).toContain('could not be saved');
});

test('a message without a file is dropped', async () => {
  await send({ action: 'save', base64: undefined });
  expect(Files.save).not.toHaveBeenCalled();
});

test('the page can read what this build can do', () => {
  expect(APP_USER_AGENT).toBe('CylinderKhataApp/1.2.3 Features/files');
});
