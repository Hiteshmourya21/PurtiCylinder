# Android WebView Shell (Phase 1+2) + Single-Session Backend Enforcement

**Date**: 2026-09-14

## What was being built or changed

Phase 1 (stability) + Phase 2 (auth/session bridge) of `2026-09-14-2200-rn-shell-and-realtime-architecture.md`'s migration plan: replaced the entire Expo-managed `App/` (obsolete business-logic screens, now fully superseded by the `/user`/`/delivery` web portals) with a bare React Native WebView shell for the renamed product, CylinderKhata. Alongside it — added per explicit user request during plan review, not in the original architecture doc — real backend enforcement of a single-session-per-role-class rule.

## Why it was required

The architecture doc established that the shell should be thin (WebView container + native bridge only) and that 100% of business UI/logic stays in the web app. Building it was the natural next step once that doc was approved. The session-enforcement addition came from the user's own refinement during plan review: **Admin** gets one web session AND one app session simultaneously (two independent slots); **Delivery Agent** gets only one session total, on either platform (a single shared slot — logging in elsewhere ends the first). Consumer and platform_admin are unrestricted. This needed real server-side validation since a client can't enforce this against itself.

## What was implemented

### RN Shell (`App/`)
- Fresh scaffold via `@react-native-community/cli` (RN 0.87.1, React 19.2.3, TypeScript, New Architecture on by default), Android-only (`ios/` removed).
- `android/app/build.gradle`: `uat`/`prod` product flavors (build-time environment separation, not runtime) with per-flavor `WEB_BASE_URL` `BuildConfig` fields (currently placeholder URLs — pending real hosted UAT/PROD URLs) and an `applicationIdSuffix` on `uat` so both variants can install side by side.
- `AppConfigModule.kt`/`AppConfigPackage.kt`: minimal legacy native module (not TurboModule — New Architecture still supports legacy modules via its interop layer) exposing the active flavor's `BuildConfig` fields to JS.
- `src/screens/WebViewShell.tsx`: the app's one screen — full-bleed `WebView` at `WEB_BASE_URL`, `BackHandler` delegating to `webView.goBack()` while history exists, loading spinner until `onLoadEnd`.
- `src/bridge/nativeBridge.ts` + `src/session/sessionStore.ts`: parses `{type: 'AUTH_STATE'|'LOGGED_OUT', ...}` messages from the WebView, persists/clears a lightweight `{userId, role, agencyId}` marker via AsyncStorage. This marker is explicitly NOT the auth token — tokens stay in the WebView's own `localStorage`, unchanged, since the backend already returns them in the JSON response body for exactly this reason.
- Confirmed template defaults already satisfy every Android platform requirement: New Architecture on, `compileSdkVersion=37`/`targetSdkVersion=36` (API 36), `ndkVersion=27.1.12297006` (16KB-page-size compliant), `minSdkVersion=24`.

### Frontend bridge wiring (`frontend/`)
- New `src/utils/nativeBridge.ts`: `isInNativeShell()`, `currentPlatform()`, `notifyNative(...)` — a no-op outside the WebView, zero effect on desktop browser tabs.
- Each portal's login form (`LoginForm`/`UserLoginForm`/`DeliveryLoginForm`) now passes `platform: currentPlatform()` on login and calls `notifyNative({type: 'AUTH_STATE', ...})` on success.
- Each portal's shell (`AdminShell`/`UserShell`/`DeliveryShell`) `handleLogout()` now calls the new `/auth/logout` endpoint with `platform`, then `notifyNative({type: 'LOGGED_OUT'})`, before the existing local-storage-clear/redirect.

### Backend session enforcement (`backend/`)
- `User` schema: `sessionTokens: {web: string|null, app: string|null}`.
- `LoginDto`/new `LogoutDto`: optional `platform?: 'web'|'app'` (default `'web'`).
- `AuthService`: `claimSession(user, platform)` — no-op for roles outside `[ADMIN, DELIVERY_AGENT]`; for Admin, sets only the claimed platform's slot (`{...current, [platform]: sessionId}`); for Delivery Agent, clears both slots and sets only the claimed one (`{web: null, app: null, [platform]: sessionId}`), enforcing the single-shared-slot rule. `{sessionId, platform}` is embedded **only in the refresh token** (never the access token) — validated once per refresh, not per request, for performance.
- `refresh()`: compares the token's `sessionId` against `user.sessionTokens[platform]`; mismatch throws `UnauthorizedAppException('SESSION_INVALIDATED', ...)`. A refresh token with no `sessionId` at all (pre-existing, issued before this change) is treated as valid — rollout safety, so deploying this doesn't force-log-out every currently-logged-in admin/agent; enforcement only starts from each user's next fresh login.
- New `POST /auth/logout` (didn't exist before) — nulls just the one platform's slot.
- **Zero new frontend error-handling code needed**: the existing axios refresh-failure interceptor already hard-redirects to login on any refresh failure, so a kicked-out session is force-logged-out through plumbing that already existed.

## Important architectural decisions

- **MMKV rejected for the session marker.** `react-native-mmkv` v4 is a "Nitro Modules" rewrite (`createMMKV()` not `new MMKV()`, plus a `react-native-nitro-modules` peer dependency) — too bleeding-edge for data that isn't sensitive. Swapped to `@react-native-async-storage/async-storage` before it became a build-time surprise.
- **`react-native-webview` typing quirk worked around, not patched.** Its `package.json` `typings` field points TypeScript at the root `index.d.ts`, which declares `class WebView<P = undefined> extends Component<WebViewProps & P>`. JSX with no explicit generic falls back to that `undefined` default, and `WebViewProps & undefined` collapses to `never` — the "props: never" overload error. Fixed by explicitly instantiating the generic (`useRef<WebView<object>>`, `<WebView<object> .../>`) everywhere `WebView` is used as a type or JSX tag — a compile-time-only fix, no runtime behavior change.
- **`@react-native-async-storage/async-storage`'s `/jest` mock is ESM-only** (no commonjs build in this version) and isn't covered by `@react-native/jest-preset`'s default `transformIgnorePatterns` (which only whitelists `react-native` itself and `@react-native-community`). Fixed by extending `transformIgnorePatterns` in `jest.config.js` to also let this package through Babel transform, rather than trying to require a CJS build that doesn't exist.
- **Session validation only at refresh time, not per-request** — deliberate performance choice; a kicked-out session still works until its short-lived access token naturally expires, which is an acceptable bound given the existing access-token TTL.

## Problems encountered

- A scaffolding bug in the RN CLI produced a malformed Java package directory (`java/com/com.cylinderkhata.app/`, literal dots) instead of a properly nested one — fixed by manually moving the Kotlin files into `java/com/cylinderkhata/app/`.
- All uncommitted work for this unit had been done directly on the `claude` branch rather than a feature branch, breaking the established per-unit-of-work convention — caught before any commit, fixed with `git checkout -b feature/rn-shell-and-session-enforcement` (non-destructive; carries the working-tree changes to the new branch).

## Tests/build/verification performed

Per the user's explicit instruction, **no Android build/run/device verification was performed by the assistant** — that's the user's own responsibility (`react-native doctor`, Gradle, `adb`, emulators all deliberately untouched). What was verified:
- Backend: `tsc --noEmit` + `nest build` clean; live curl-based verification on a standalone instance (port 5097, stopped afterward) — delivery-agent single-slot kick-out confirmed via `SESSION_INVALIDATED` on the first session's next refresh after a second-platform login; admin's two independent slots confirmed to coexist; logout-then-refresh-fails confirmed; consumer/no-platform login confirmed unaffected.
- Frontend: `tsc --noEmit` and ESLint clean on all touched files.
- RN shell: `tsc --noEmit`, ESLint, and `npm test` (Jest) all clean.
