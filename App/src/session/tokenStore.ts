import AsyncStorage from '@react-native-async-storage/async-storage';

// The actual auth tokens, now mirrored here from the WebView's localStorage
// (frontend/src/utils/api/tokenStorage.ts's save()/clear() call notifyNative
// on every login/refresh/logout — see nativeBridge.ts). This is a *copy* for
// durability across WebView data resets, not the source of truth: the web
// app still owns the real session lifecycle (login, refresh, logout), this
// just lets WebViewShell re-seed localStorage before the page's own JS runs
// so a returning user lands straight on their dashboard instead of a login
// screen. See superpower/2026-09-15-* for why this replaced the earlier
// "tokens never leave the WebView" design.
export type Portal = 'admin' | 'user' | 'delivery';

const PORTALS: readonly Portal[] = ['admin', 'user', 'delivery'];

export interface PortalTokens {
  accessToken: string;
  refreshToken: string;
}

const TOKENS_KEY_PREFIX = 'cylinderkhata.tokens.';
// Deliberately NOT cleared on logout — remembers which portal's login page
// to open next time, per the user's explicit "open the right admin/
// delivery/user login page" requirement, even once there are no tokens left
// to restore.
const LAST_USER_TYPE_KEY = 'cylinderkhata.lastUserType';

function isPortal(value: string | null | undefined): value is Portal {
  return !!value && (PORTALS as readonly string[]).includes(value);
}

export async function saveTokens(portal: string, tokens: PortalTokens): Promise<void> {
  if (!isPortal(portal)) return;
  await AsyncStorage.setItem(TOKENS_KEY_PREFIX + portal, JSON.stringify(tokens));
  await AsyncStorage.setItem(LAST_USER_TYPE_KEY, portal);
}

export async function readTokens(portal: Portal): Promise<PortalTokens | null> {
  const raw = await AsyncStorage.getItem(TOKENS_KEY_PREFIX + portal);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PortalTokens;
  } catch {
    return null;
  }
}

export async function clearTokens(portal?: string): Promise<void> {
  if (portal) {
    if (isPortal(portal)) await AsyncStorage.removeItem(TOKENS_KEY_PREFIX + portal);
    return;
  }
  // No portal named (e.g. a hard session-expiry logout that didn't specify
  // one) — clear every cached portal defensively rather than leave a stale
  // token that would just fail on next restore anyway.
  await Promise.all(PORTALS.map(p => AsyncStorage.removeItem(TOKENS_KEY_PREFIX + p)));
}

export async function readLastUserType(): Promise<Portal | null> {
  const value = await AsyncStorage.getItem(LAST_USER_TYPE_KEY);
  return isPortal(value) ? value : null;
}
