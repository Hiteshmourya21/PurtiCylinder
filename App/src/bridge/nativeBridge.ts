import { saveSessionMarker, clearSessionMarker } from '../session/sessionStore';

// Mirrors frontend/src/utils/nativeBridge.ts's message shape exactly — the
// two sides of one protocol, kept in sync by hand since they live in
// separate projects. Web → native only for now; native → web (e.g. a forced
// logout pushed from a "signed in elsewhere" notification) is Phase 3, once
// push notifications exist.
type NativeBridgeMessage =
  | { type: 'AUTH_STATE'; userId: string; role: string; agencyId: string | null }
  | { type: 'LOGGED_OUT' };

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
    case 'LOGGED_OUT':
      clearSessionMarker().catch(() => {});
      break;
  }
}
