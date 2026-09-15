// The backend returns tokens in the JSON body (not cookies) so the same auth
// flow works for this web app, the future WebView-wrapped mobile app, and
// Swagger/API testing. Each portal gets its own storage keys (own instance of
// this factory) so an admin, a customer, and a delivery agent can all be
// logged in at once in the same browser (different tabs) without clobbering
// each other's tokens — this matters for the live demo, where all three
// portals interact in the same session.
import { notifyNative } from "../nativeBridge";

function isBrowser() {
  return typeof window !== "undefined";
}

export interface TokenStorage {
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  save(accessToken: string, refreshToken: string): void;
  saveAccessToken(accessToken: string): void;
  clear(): void;
}

export function createTokenStorage(portal: string): TokenStorage {
  const ACCESS_TOKEN_KEY = `pc_${portal}_access_token`;
  const REFRESH_TOKEN_KEY = `pc_${portal}_refresh_token`;

  return {
    getAccessToken() {
      if (!isBrowser()) return null;
      return window.localStorage.getItem(ACCESS_TOKEN_KEY);
    },
    getRefreshToken() {
      if (!isBrowser()) return null;
      return window.localStorage.getItem(REFRESH_TOKEN_KEY);
    },
    save(accessToken: string, refreshToken: string) {
      if (!isBrowser()) return;
      window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
      window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      // Mirror into native AsyncStorage (no-op outside the app shell) — runs
      // on both login AND every silent token refresh, since this is the one
      // place both paths write through. Native re-seeds the WebView's
      // localStorage from this copy on next cold start, so a login survives
      // even if the WebView's own storage gets reset. See nativeBridge.ts.
      notifyNative({ type: "AUTH_TOKENS", portal, accessToken, refreshToken });
    },
    saveAccessToken(accessToken: string) {
      if (!isBrowser()) return;
      window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    },
    clear() {
      if (!isBrowser()) return;
      window.localStorage.removeItem(ACCESS_TOKEN_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
      notifyNative({ type: "LOGGED_OUT", portal });
    },
  };
}

export const adminTokenStorage = createTokenStorage("admin");
export const userTokenStorage = createTokenStorage("user");
export const deliveryTokenStorage = createTokenStorage("delivery");
export const utilityTokenStorage = createTokenStorage("utility");
