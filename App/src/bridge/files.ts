import { NativeModules, ToastAndroid } from 'react-native';

export interface FileMessage {
  type: 'FILE';
  action: 'save' | 'share';
  name: string;
  mimeType: string;
  base64: string;
}

// Backed by FileModule.kt.
const Files = NativeModules.Files as
  | {
      save: (
        name: string,
        mimeType: string,
        base64: string,
      ) => Promise<boolean>;
      share: (name: string, mimeType: string, base64: string) => Promise<null>;
    }
  | undefined;

const say = (text: string) => ToastAndroid.show(text, ToastAndroid.LONG);

export async function handleFile({
  action,
  name,
  mimeType,
  base64,
}: FileMessage): Promise<void> {
  if (
    typeof name !== 'string' ||
    typeof mimeType !== 'string' ||
    typeof base64 !== 'string'
  )
    return;
  try {
    if (action === 'share') {
      await Files!.share(name, mimeType, base64);
    } else if (await Files!.save(name, mimeType, base64)) {
      say(`Saved in Downloads / डाउनलोड में सेव हुआ: ${name}`);
    }
  } catch {
    say('The file could not be saved. / फ़ाइल सेव नहीं हो सकी।');
  }
}
