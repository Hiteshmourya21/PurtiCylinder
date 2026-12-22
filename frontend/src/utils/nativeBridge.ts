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

/**
 * What the installed app can do. Someone may use an app that is months older than
 * this page, so check it before showing a button that needs the app.
 * The list is FEATURES in App/src/config/appConfig.ts.
 */
export type AppFeature = "files";

export function appCan(feature: AppFeature): boolean {
  if (!isInNativeShell()) return false;
  const features = / Features\/([\w.]+)/.exec(navigator.userAgent)?.[1] ?? "";
  return features.split(".").includes(feature);
}

/** For example "1.1.0". Null in a browser, and in an app from before it was told (V2-62). */
export function appVersion(): string | null {
  if (!isInNativeShell()) return null;
  return /CylinderKhataApp\/([\w.]+)/.exec(navigator.userAgent)?.[1] ?? null;
}

/** The one platform value the backend's single-session enforcement cares about — see backend.md's AuthService.login/refresh/logout. */
export function currentPlatform(): "web" | "app" {
  return isInNativeShell() ? "app" : "web";
}

type NativeBridgeMessage =
  | { type: "AUTH_STATE"; userId: string; role: string; agencyId: string | null }
  | { type: "AUTH_TOKENS"; portal: string; accessToken: string; refreshToken: string }
  | { type: "LOGGED_OUT"; portal?: string }
  // Android WebView has no window.print()/popup support — the shell prints
  // this full HTML document natively instead. See utils/printReport.ts.
  | { type: "PRINT_HTML"; html: string; title: string; baseUrl: string }
  // The answer to BACK_PRESSED. See providers/AppBackButton.tsx.
  | { type: "BACK_RESULT"; exit: boolean }
  // The colours around the page, for the strips behind Android's bars. See providers/AppLook.tsx.
  | { type: "LOOK"; top: string; bottom: string; page: string }
  // Android WebView can't save or share a file made on the page. See utils/saveFile.ts.
  | { type: "FILE"; action: "save" | "share"; name: string; mimeType: string; base64: string };

export function notifyNative(message: NativeBridgeMessage): void {
  if (!isInNativeShell()) return;
  window.ReactNativeWebView!.postMessage(JSON.stringify(message));
}

// The native -> web direction (App/src/push/registerPush.ts and
// App/src/bridge/nativeBridge.ts send these via webViewRef.current.
// postMessage(...)). On Android (the only platform this shell targets),
// react-native-webview's native side dispatches this as a `message` event on
// `document`, NOT `window` — verified directly in the installed package's
// Android source (RNCWebViewManagerImpl.kt / RNCWebViewManager.java, both
// old and new architecture). A window-only listener never fires; this was a
// real bug that silently broke every native->web message (FCM_TOKEN and
// NOTIFICATION_TAPPED) on real devices. Listen on both — document because
// that's what Android actually uses, window in case a future iOS build or a
// react-native-webview version change ever dispatches there instead.
type NativeToWebMessage =
  // previousToken is set when the native side's own last-sent token (see
  // App/src/push/lastTokenStore.ts) differs from this one — FCM rotates
  // tokens (reinstall, data clear, Firebase Installation reset), and without
  // this the backend just accumulates every old token in User.deviceTokens
  // forever instead of replacing the stale one — see
  // superpower/2026-09-16-0000-push-notification-root-cause-fix.md.
  | { type: "FCM_TOKEN"; token: string; previousToken?: string }
  | {
      type: "NOTIFICATION_TAPPED";
      data: { notificationId?: string; type?: string; relatedOrder?: string; relatedCustomer?: string };
    }
  // RN AppState transitions, relayed from WebViewShell.tsx — evidence for
  // Managing Pro's app-active-time tracking, not attendance itself (see
  // the 2026-09-18 attendance-redesign brief §7/§8). Only ever fires
  // inside the native shell; a plain browser tab never receives these.
  | { type: "APP_FOREGROUND"; at: string }
  | { type: "APP_BACKGROUND"; at: string }
  // The phone's back button. The app waits for a BACK_RESULT.
  | { type: "BACK_PRESSED" };

function isNativeToWebMessage(value: unknown): value is NativeToWebMessage {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  if (type === "FCM_TOKEN") {
    const v = value as { token?: unknown; previousToken?: unknown };
    return typeof v.token === "string" && (v.previousToken === undefined || typeof v.previousToken === "string");
  }
  if (type === "BACK_PRESSED") return true;
  if (type === "NOTIFICATION_TAPPED") return typeof (value as { data?: unknown }).data === "object";
  if (type === "APP_FOREGROUND" || type === "APP_BACKGROUND") {
    return typeof (value as { at?: unknown }).at === "string";
  }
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

  document.addEventListener("message", listener as EventListener);
  window.addEventListener("message", listener);
  return () => {
    document.removeEventListener("message", listener as EventListener);
    window.removeEventListener("message", listener);
  };
}

// An FCM token can arrive from native (see WebViewShell.tsx's registerPush)
// before any portal's AuthWrapper exists to catch it — e.g. the app cold-
// starts straight to a login page, which mounts no useDeviceTokenRegistration
// at all. window.addEventListener('message', ...) only fires for events
// AFTER a listener is attached, so a token that arrives during that gap was
// previously lost outright. This is a *global* capture — mount it once, at
// the app root (see providers.tsx), regardless of auth state — that persists
// any arriving token to localStorage (survives the route change from
// /admin/login to /admin/dashboard, unlike React state scoped to a layout
// that gets torn down). Whichever portal's AuthWrapper mounts later, once
// the user is actually authenticated, calls takePendingFcmToken() to pick it
// up — see useDeviceTokenRegistration.ts.
const PENDING_FCM_TOKEN_KEY = "pc_pending_fcm_token";

export function captureNativeMessagesGlobally(): () => void {
  return onNativeMessage((message) => {
    if (message.type === "FCM_TOKEN" && typeof window !== "undefined") {
      window.localStorage.setItem(
        PENDING_FCM_TOKEN_KEY,
        JSON.stringify({ token: message.token, previousToken: message.previousToken }),
      );
    }
  });
}

/** Reads and clears any FCM token captured before a listener existed to register it. */
export function takePendingFcmToken(): { token: string; previousToken?: string } | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(PENDING_FCM_TOKEN_KEY);
  if (!raw) return null;
  window.localStorage.removeItem(PENDING_FCM_TOKEN_KEY);
  try {
    const parsed = JSON.parse(raw) as { token?: unknown; previousToken?: unknown };
    if (typeof parsed.token !== "string") return null;
    return { token: parsed.token, previousToken: typeof parsed.previousToken === "string" ? parsed.previousToken : undefined };
  } catch {
    return null;
  }
}
