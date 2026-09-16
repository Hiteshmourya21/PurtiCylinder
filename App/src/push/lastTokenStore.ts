import AsyncStorage from '@react-native-async-storage/async-storage';

// Tracks the last FCM token this device actually sent to the web app, so a
// token rotation (app reinstall, Firebase Installation reset, or a normal
// onTokenRefresh) can tell the backend to replace the old token instead of
// just accumulating another one in User.deviceTokens forever — see
// registerPush.ts's sendToken(). Separate from session/tokenStore.ts (auth
// tokens) since this has nothing to do with login sessions.
const LAST_FCM_TOKEN_KEY = 'cylinderkhata.lastFcmToken';

export async function readLastFcmToken(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_FCM_TOKEN_KEY);
}

export async function saveLastFcmToken(token: string): Promise<void> {
  await AsyncStorage.setItem(LAST_FCM_TOKEN_KEY, token);
}
