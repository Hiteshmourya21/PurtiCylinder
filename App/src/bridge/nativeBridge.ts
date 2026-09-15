import { saveSessionMarker, clearSessionMarker } from '../session/sessionStore';
import { saveTokens, clearTokens } from '../session/tokenStore';

// Mirrors frontend/src/utils/nativeBridge.ts's message shape exactly — the
// two sides of one protocol, kept in sync by hand since they live in
// separate projects.
type NativeBridgeMessage =
  | { type: 'AUTH_STATE'; userId: string; role: string; agencyId: string | null }
  | { type: 'AUTH_TOKENS'; portal: string; accessToken: string; refreshToken: string }
  | { type: 'LOGGED_OUT'; portal?: string };

export function handleBridgeMessage(rawData: string): void {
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
  }
}
