// Talks to the CylinderKhata React Native shell when this page is running
// inside its WebView. Every function here is a safe no-op in a real browser
// tab (isInNativeShell() is the only thing that ever checks), so nothing in
// this file changes desktop-web behavior.
//
// See superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md §C/§E
// for the full design — tokens themselves never cross this bridge, only a
// lightweight "who's logged in" signal the shell uses for its own session
// marker and (later) push-topic subscription.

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
  | { type: "LOGGED_OUT" };

export function notifyNative(message: NativeBridgeMessage): void {
  if (!isInNativeShell()) return;
  window.ReactNativeWebView!.postMessage(JSON.stringify(message));
}

// The one native -> web direction (App/src/push/registerPush.ts sends this
// via webViewRef.current.postMessage(...), which react-native-webview
// delivers as a standard `message` event on `window` — Android only, no
// `document` fallback needed since this project has no iOS build).
type NativeToWebMessage = { type: "FCM_TOKEN"; token: string };

function isNativeToWebMessage(value: unknown): value is NativeToWebMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { type?: unknown }).type === "FCM_TOKEN" &&
    typeof (value as { token?: unknown }).token === "string"
  );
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
