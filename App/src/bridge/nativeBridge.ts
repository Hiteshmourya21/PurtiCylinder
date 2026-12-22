import { NativeModules } from 'react-native';
import { handleFile, type FileMessage } from './files';
import { saveSessionMarker, clearSessionMarker } from '../session/sessionStore';
import { saveLook } from '../session/lookStore';
import { saveTokens, clearTokens } from '../session/tokenStore';

// Mirrors frontend/src/utils/nativeBridge.ts's message shape exactly — the
// two sides of one protocol, kept in sync by hand since they live in
// separate projects.
type NativeBridgeMessage =
  | { type: 'AUTH_STATE'; userId: string; role: string; agencyId: string | null }
  | { type: 'AUTH_TOKENS'; portal: string; accessToken: string; refreshToken: string }
  | { type: 'LOGGED_OUT'; portal?: string }
  | { type: 'PRINT_HTML'; html: string; title: string; baseUrl: string }
  | { type: 'LOOK'; top: string; bottom: string; page: string }
  | { type: 'BACK_RESULT'; exit: boolean }
  | FileMessage;

// Backed by PrintModule.kt — Android WebView can't print or open popups on its
// own, so the web app hands printable HTML over to the system print dialog.
const PrintNative = NativeModules.Print as
  | { printHtml: (html: string, title: string, baseUrl: string) => void }
  | undefined;

export function handleBridgeMessage(rawData: string, on?: { backResult: (exit: boolean) => void }): void {
  let message: NativeBridgeMessage;
  try {
    message = JSON.parse(rawData) as NativeBridgeMessage;
  } catch {
    return; // not JSON, or not ours — ignore rather than throw
  }

  switch (message.type) {
    case 'AUTH_STATE':
      saveSessionMarker({ userId: message.userId, role: message.role, agencyId: message.agencyId }).catch(() => {});
      break;
    case 'AUTH_TOKENS':
      saveTokens(message.portal, { accessToken: message.accessToken, refreshToken: message.refreshToken }).catch(
        () => {},
      );
      break;
    case 'LOGGED_OUT':
      clearSessionMarker().catch(() => {});
      clearTokens(message.portal).catch(() => {});
      break;
    case 'PRINT_HTML':
      if (typeof message.html === 'string' && typeof message.baseUrl === 'string') {
        PrintNative?.printHtml(message.html, message.title ?? '', message.baseUrl);
      }
      break;
    case 'LOOK':
      saveLook(message);
      break;
    case 'BACK_RESULT':
      on?.backResult(message.exit === true);
      break;
    case 'FILE':
      handleFile(message);
      break;
  }
}
