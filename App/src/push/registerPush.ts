import { PermissionsAndroid, Platform } from 'react-native';
import messaging, { type FirebaseMessagingTypes } from '@react-native-firebase/messaging';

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
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
}

function sendToken(sendToWeb: SendToWeb, token: string): void {
  sendToWeb(JSON.stringify({ type: 'FCM_TOKEN', token }));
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
// it just means push doesn't work until that's set up. Returns an unsubscribe
// for the token-refresh/tap listeners, to call from the caller's effect cleanup.
export function registerPush(sendToWeb: SendToWeb): () => void {
  let cancelled = false;

  (async () => {
    try {
      await ensureNotificationPermission();
      const token = await messaging().getToken();
      if (!cancelled) sendToken(sendToWeb, token);

      // Cold start (app was fully killed): the tap that launched the app is
      // only available here, not via onNotificationOpenedApp below.
      const initialMessage = await messaging().getInitialNotification();
      if (!cancelled && initialMessage) sendNotificationTap(sendToWeb, initialMessage);
    } catch {
      // No Firebase config yet, or permission denied — push just doesn't
      // work until that's resolved; nothing else in the app depends on it.
    }
  })();

  const unsubscribeTokenRefresh = messaging().onTokenRefresh(token => {
    sendToken(sendToWeb, token);
  });

  // App was backgrounded (not killed) and got reopened via a notification tap.
  const unsubscribeNotificationOpened = messaging().onNotificationOpenedApp(remoteMessage => {
    sendNotificationTap(sendToWeb, remoteMessage);
  });

  return () => {
    cancelled = true;
    unsubscribeTokenRefresh();
    unsubscribeNotificationOpened();
  };
}
