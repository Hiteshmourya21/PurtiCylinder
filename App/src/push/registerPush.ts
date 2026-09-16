import { PermissionsAndroid, Platform } from 'react-native';
import messaging, { type FirebaseMessagingTypes } from '@react-native-firebase/messaging';
import { readLastFcmToken, saveLastFcmToken } from './lastTokenStore';

// The shell never calls the backend itself — it only hands the token to the
// WebView over the bridge, and the web app (already authenticated) makes the
// actual POST /users/me/device-token call. Same "web app owns the API
// calls" principle as the rest of this shell — see App/app.md.
type SendToWeb = (message: string) => void;

async function ensureNotificationPermission(): Promise<void> {
  // POST_NOTIFICATIONS is a runtime permission only from Android 13 (API 33)
  // onward; earlier versions grant notification display by default. Also
  // must be declared in AndroidManifest.xml or this request silently fails.
  if (Platform.OS !== 'android' || Platform.Version < 33) return;
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  // Deliberately NOT throwing on denial — an FCM token is still obtainable
  // and worth registering even without display permission (the user can
  // grant it later from system Settings without the app re-registering).
  // But a denial here means the OS will silently drop every displayable
  // push until that's fixed, so it must be visible somewhere — this was
  // previously discarded entirely, making a denied-permission device
  // indistinguishable from a working one from the outside.
  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    console.warn(`[registerPush] POST_NOTIFICATIONS not granted (result: ${result}) — pushes will be silently dropped by Android until the user enables notifications for this app in system Settings.`);
  }
}

// FCM rotates the token on reinstall, app data clear, or a Firebase
// Installation reset — onTokenRefresh only hands us the NEW value, so
// without tracking the last one ourselves the backend just accumulates
// dead tokens in User.deviceTokens forever (one real device ends up with
// several, some silently undeliverable — see
// superpower/2026-09-16-0000-push-notification-root-cause-fix.md). Compare
// against the last token this device actually sent and include it as
// `previousToken` so the backend can swap it out instead of appending.
async function sendToken(sendToWeb: SendToWeb, token: string): Promise<void> {
  const previousToken = await readLastFcmToken();
  sendToWeb(
    JSON.stringify({
      type: 'FCM_TOKEN',
      token,
      ...(previousToken && previousToken !== token ? { previousToken } : {}),
    }),
  );
  await saveLastFcmToken(token);
}

// Relays a tapped notification's data payload to the web app so it can
// navigate to the same route the in-app bell would have used for it (see
// frontend/src/hooks/push/useNotificationTapNavigation.ts +
// utils/notificationLink.ts). `remoteMessage.data` values are always
// strings (FCM data-payload constraint), matching what the backend sends —
// see backend/src/modules/notifications/notifications.service.ts.
function sendNotificationTap(sendToWeb: SendToWeb, remoteMessage: FirebaseMessagingTypes.RemoteMessage): void {
  sendToWeb(JSON.stringify({ type: 'NOTIFICATION_TAPPED', data: remoteMessage.data ?? {} }));
}

// Best-effort, fire-and-forget — a permission denial or a missing
// google-services.json (no Firebase config yet) must never crash the app;
// it just means push doesn't work until that's set up. Errors are logged
// (not swallowed silently) so a broken Firebase config is visible in
// `adb logcat` / Metro instead of looking identical to a granted, working
// setup — a prior version of this file swallowed everything, which made a
// real device's "push never arrives" report undiagnosable from the outside.
// Returns an unsubscribe for the token-refresh/tap listeners, to call from
// the caller's effect cleanup.
export function registerPush(sendToWeb: SendToWeb): () => void {
  let cancelled = false;

  (async () => {
    try {
      await ensureNotificationPermission();
      const token = await messaging().getToken();
      if (!cancelled) await sendToken(sendToWeb, token);

      // Cold start (app was fully killed): the tap that launched the app is
      // only available here, not via onNotificationOpenedApp below.
      const initialMessage = await messaging().getInitialNotification();
      if (!cancelled && initialMessage) sendNotificationTap(sendToWeb, initialMessage);
    } catch (err) {
      // No Firebase config yet, permission denied, or Firebase app not
      // initialized (missing google-services.json at build time) — push
      // just doesn't work until that's resolved; nothing else in the app
      // depends on it. Logged so this is diagnosable on a real device.
      console.warn('[registerPush] initial token/permission flow failed', err);
    }
  })();

  let unsubscribeTokenRefresh = () => {};
  let unsubscribeNotificationOpened = () => {};
  try {
    unsubscribeTokenRefresh = messaging().onTokenRefresh(token => {
      sendToken(sendToWeb, token).catch(err => console.warn('[registerPush] failed to send refreshed token', err));
    });

    // App was backgrounded (not killed) and got reopened via a notification tap.
    unsubscribeNotificationOpened = messaging().onNotificationOpenedApp(remoteMessage => {
      sendNotificationTap(sendToWeb, remoteMessage);
    });
  } catch (err) {
    // messaging() itself throws synchronously if the native Firebase app
    // was never initialized — must not crash the WebViewShell mount.
    console.warn('[registerPush] failed to attach token-refresh/tap listeners', err);
  }

  return () => {
    cancelled = true;
    unsubscribeTokenRefresh();
    unsubscribeNotificationOpened();
  };
}
