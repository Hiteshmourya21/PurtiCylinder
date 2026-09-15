// Talks to the CylinderKhata React Native shell when this page is running
// inside its WebView. Every function here is a safe no-op in a real browser
// tab (isInNativeShell() is the only thing that ever checks), so nothing in
// this file changes desktop-web behavior.
//
// See superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md §C/§E
// for the original design, and superpower/2026-09-15-* (login persistence +
// push tap-to-navigate fixes) for why AUTH_TOKENS/NOTIFICATION_TAPPED were
// added on top of it: tokens now also get mirrored into native AsyncStorage
// (durable across WebView data resets) so the shell can re-seed localStorage
// on next launch instead of showing a login screen every cold start.

declare global {
  interface Window {
    ReactNativeWebView?: {
      postMessage: (message: string) => void;
    };
  }
}

export function isInNativeShell(): boolean {
  return typeof window !== "undefined" && !!window.ReactNativeWebView;
}

/** The one platform value the backend's single-session enforcement cares about — see backend.md's AuthService.login/refresh/logout. */
export function currentPlatform(): "web" | "app" {
  return isInNativeShell() ? "app" : "web";
}

type NativeBridgeMessage =
  | { type: "AUTH_STATE"; userId: string; role: string; agencyId: string | null }
  | { type: "AUTH_TOKENS"; portal: string; accessToken: string; refreshToken: string }
  | { type: "LOGGED_OUT"; portal?: string };

export function notifyNative(message: NativeBridgeMessage): void {
  if (!isInNativeShell()) return;
  window.ReactNativeWebView!.postMessage(JSON.stringify(message));
}

// The native -> web direction (App/src/push/registerPush.ts and
// App/src/bridge/nativeBridge.ts send these via webViewRef.current.
// postMessage(...), which react-native-webview delivers as a standard
// `message` event on `window` — Android only, no iOS build exists here).
type NativeToWebMessage =
  | { type: "FCM_TOKEN"; token: string }
  | {
      type: "NOTIFICATION_TAPPED";
      data: { notificationId?: string; relatedOrder?: string; relatedCustomer?: string };
    };

function isNativeToWebMessage(value: unknown): value is NativeToWebMessage {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  if (type === "FCM_TOKEN") return typeof (value as { token?: unknown }).token === "string";
  if (type === "NOTIFICATION_TAPPED") return typeof (value as { data?: unknown }).data === "object";
  return false;
}

/** No-op outside the native shell (nothing ever posts a `message` event there in this shape). Returns an unsubscribe. */
export function onNativeMessage(handler: (message: NativeToWebMessage) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const listener = (event: MessageEvent) => {
    if (typeof event.data !== "string") return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(event.data);
    } catch {
      return; // not JSON, or not ours — ignore rather than throw
    }
    if (isNativeToWebMessage(parsed)) handler(parsed);
  };

  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}
