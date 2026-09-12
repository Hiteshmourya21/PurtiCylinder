// The backend returns tokens in the JSON body (not cookies) so the same auth
// flow works for this web app, the future WebView-wrapped mobile app, and
// Swagger/API testing. This module is the admin portal's token store;
// user/delivery/utility portals get their own instance of this same pattern
// (own storage keys) when those portals are built — see frontend.md.
const ACCESS_TOKEN_KEY = "pc_admin_access_token";
const REFRESH_TOKEN_KEY = "pc_admin_refresh_token";

function isBrowser() {
  return typeof window !== "undefined";
}

export const adminTokenStorage = {
  getAccessToken(): string | null {
    if (!isBrowser()) return null;
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  },
  getRefreshToken(): string | null {
    if (!isBrowser()) return null;
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  },
  save(accessToken: string, refreshToken: string) {
    if (!isBrowser()) return;
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },
  saveAccessToken(accessToken: string) {
    if (!isBrowser()) return;
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  },
  clear() {
    if (!isBrowser()) return;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};
