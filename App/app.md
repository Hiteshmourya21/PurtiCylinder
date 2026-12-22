# CylinderKhata Android Shell — Architecture

_Last documented: 2026-09-15. This reflects the codebase as it exists today._

## 1. What this project is (and isn't)

`App/` is a **thin native Android wrapper** around the existing Next.js web app (`frontend/`), not an independent application. All business UI and business logic — dashboards, orders, ledgers, everything — lives in the web app and is rendered inside a full-screen WebView. This project owns only:

- The WebView container and its lifecycle.
- A native↔web bridge for auth/session state.
- Build-time UAT/PROD environment separation.
- (Later, per the phased plan below) push notifications and native capabilities the web can't reach.

See `superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md` for the full architecture rationale (why no sockets yet, the "thin event, fat refetch" real-time design, the auth lifecycle, deployment model). This file documents just the shell itself.

The prior Expo-managed `App/` (JS, `delivery_agent`/`consumer` screens hitting REST directly) has been fully replaced — its screens were dead weight once `/user` and `/delivery` shipped as web portals (see `frontend.md` §10). That migration is complete; this is the resulting shell.

## 2. Tech Stack

| Concern | Choice |
|---|---|
| Framework | Bare React Native CLI (not Expo — see `futureImprovement.md`), RN 0.87.1, React 19.2.3 |
| Architecture | New Architecture (`newArchEnabled=true`, template default) |
| Language | TypeScript |
| Platform | Android only — no `ios/` folder |
| Core dependency | `react-native-webview` — the WebView itself |
| Session marker | `@react-native-async-storage/async-storage` |
| Package | `com.cylinderkhata.app` |

Only two runtime dependencies were added beyond the RN template: `react-native-webview` and `@react-native-async-storage/async-storage`. No navigation library, no state management library, no UI kit — there's exactly one screen, and all real state lives in the web app.

`react-native-mmkv` was considered for the session marker and rejected: v4 is a "Nitro Modules" rewrite (`createMMKV()` instead of `new MMKV()`, plus a `react-native-nitro-modules` peer dependency) — too bleeding-edge for data that isn't sensitive (a role name and two ids, not tokens). AsyncStorage's plain async API is the better fit for the boring/stable mandate here.

## 3. Folder Structure

```
App/
  App.tsx                          root: SafeAreaProvider + StatusBar + WebViewShell
  android/
    app/build.gradle               product flavors (uat/prod), BuildConfig fields
    app/src/main/java/com/cylinderkhata/app/
      MainActivity.kt, MainApplication.kt   RN template
      AppConfigModule.kt, AppConfigPackage.kt   legacy native module exposing BuildConfig to JS
  src/
    config/
      appConfig.ts                 reads NativeModules.AppConfig → WEB_BASE_URL, ENVIRONMENT
    session/
      sessionStore.ts              AsyncStorage-backed session marker (who's logged in)
      tokenStore.ts                AsyncStorage-backed *copy* of each portal's tokens + lastUserType
    bridge/
      nativeBridge.ts              parses WebView → native postMessage protocol
    screens/
      WebViewShell.tsx             the one screen: full-bleed WebView + back-button handling
  jest.config.js, jest.setup.js    native-module mocks for `npm test`
```

## 4. The WebView Shell

`WebViewShell.tsx` reads native's cached session (§5) once on mount, then renders a full-screen `WebView` pointed at either that portal's dashboard (tokens seeded into `localStorage` before the page's own JS runs, via `injectedJavaScriptBeforeContentLoaded`) or its login page (no tokens cached, but a remembered `lastUserType`) or `WEB_BASE_URL` as a last resort. The web app's own per-portal redirect/auth logic (reads `localStorage`, see `frontend.md` §9) still owns the actual auth decision — the shell is only choosing a better starting point than always loading `/` and always defaulting to `/admin/login`, which is what caused login to appear "not persisting" for non-admin users.

- **Back button** (`useBackButton.ts`): the app asks the page (`BACK_PRESSED`), and the page closes an open dialog, menu or list, or goes back, and answers `BACK_RESULT` (`frontend/src/providers/AppBackButton.tsx`). On a start page the app shows "Press back again to exit". Without an answer in half a second the app goes back by itself.
- **Loading state**: an `ActivityIndicator` overlay while the cached session resolves (near-instant — a couple of AsyncStorage reads) and again until `onLoadEnd` fires.
- **No connection** (`usePageLoad.ts`, `ConnectionScreen.tsx`): a page that fails (no internet, 5xx, or no answer in 25 s on the first load) gets a screen in English and Hindi with a retry. It also retries when the user comes back to the app. Android reports a failed page as finished just before the error, so "finished" only counts after 150 ms.
- **WebView ended by Android** (`onRenderProcessGone`, low memory): a new WebView is made instead of leaving an empty page.
- **Links** (`src/links/externalLinks.ts`): our own pages stay in the WebView; everything else (phone, UPI, WhatsApp, maps, other websites) goes to Android, also when the link asks for a new tab. Don't use `Linking.canOpenURL`: since Android 11 it says no to apps that are installed unless the manifest lists them. If the website moves to a new domain with a redirect, old app versions keep working: the address of the first page counts as ours.
- **WebView config**: `javaScriptEnabled`, `domStorageEnabled`, `sharedCookiesEnabled`, `geolocationEnabled` (needed for `LocationSharingToggle`'s `navigator.geolocation` calls to work at all — `react-native-webview` defaults this to `false`; the underlying Android runtime permission prompt is handled automatically by the library itself once `ACCESS_FINE_LOCATION` is declared in the manifest, no JS-side prompt hook needed or available in this version) — the web app's login/session/token-refresh logic runs entirely inside the WebView, unchanged from a real browser tab.
- **Native → web message buffering**: `registerPush`'s messages (FCM token, notification taps) can fire before the WebView has loaded and registered its own listener; `WebViewShell` buffers them and flushes on `onLoadEnd` instead of losing them.
- **Typing note**: `react-native-webview`'s own type declarations (`class WebView<P = undefined>`) collapse to `never` when used as a JSX tag without an explicit generic, because `WebViewProps & undefined` is `never`. Both the `useRef<WebView<object>>` and the `<WebView<object> ...>` JSX tag explicitly instantiate the generic to work around this upstream typing quirk — purely a compile-time fix, no runtime effect.

## 5. Native ↔ Web Bridge

A small typed JSON protocol carried over `window.ReactNativeWebView.postMessage(...)`:

```ts
// web → native
type NativeBridgeMessage =
  | { type: 'AUTH_STATE'; userId: string; role: string; agencyId: string | null }
  | { type: 'AUTH_TOKENS'; portal: string; accessToken: string; refreshToken: string }
  | { type: 'LOGGED_OUT'; portal?: string };

// native → web
type NativeToWebMessage =
  | { type: 'FCM_TOKEN'; token: string }
  | { type: 'NOTIFICATION_TAPPED'; data: { notificationId?: string; relatedOrder?: string; relatedCustomer?: string } };
```

- Web side: `frontend/src/utils/nativeBridge.ts` — `notifyNative(...)` is a no-op outside the WebView (zero effect on desktop browser tabs). `AUTH_STATE` fires from each portal's login success handler; `AUTH_TOKENS`/`LOGGED_OUT` now fire from `tokenStorage.ts`'s `save()`/`clear()` directly (both login *and* every silent token refresh go through `save()`, so native's copy stays current without extra wiring at each call site).
- Native side: `src/bridge/nativeBridge.ts`'s `handleBridgeMessage()` writes/clears the AsyncStorage session marker (`src/session/sessionStore.ts`) and the per-portal token cache + `lastUserType` (`src/session/tokenStore.ts`).

**Tokens now DO cross this bridge, as of 2026-09-15 — this replaces the original "tokens never leave the WebView" design** (see `superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md` §C/E for that original rationale, and `superpower/2026-09-15-*-login-persistence-and-bug-fixes.md` for why it changed). The web app is still the source of truth for the actual session lifecycle (login, refresh, logout, every API call) — native's copy is a *durable mirror* purely so `WebViewShell` can re-seed `localStorage` on a cold start, surviving cases where the WebView's own storage gets reset. `lastUserType` is deliberately never cleared on logout, so a logged-out return visit still opens the right portal's login page instead of always defaulting to admin.

**What this build can do.** The website is always the newest, the app may be months old. `FEATURES` in `src/config/appConfig.ts` is added to the user agent (`CylinderKhataApp/1.0.0 Features/files`), and the web checks it with `appCan("files")` before it shows a button that needs the app. Add a name for every new thing the page can ask for.

**Colours** (`LOOK` message, `src/session/lookStore.ts`, `NavigationBarModule.kt`): the page sends the colours at its top and bottom edge and its background. The app uses them for the strips behind Android's bars and keeps them for the next start. The start screen itself follows the phone's dark mode (`values/colors.xml`, `values-night/`).

**Files** (`FILE` message, `src/bridge/files.ts`, `FileModule.kt`): the page sends name, type and base64. `save` writes to Downloads, without a permission (before Android 10 it opens the share sheet instead). `share` opens the share sheet from a cache folder that is emptied of files older than an hour. On the web, use `saveFile()` and `shareAsImage()`.

## 6. Build Flavors (UAT/PROD)

Environment separation is **build-time**, not runtime, via Gradle product flavors in `android/app/build.gradle`:

```gradle
flavorDimensions "environment"
productFlavors {
    uat  { applicationIdSuffix ".uat"; buildConfigField "String", "WEB_BASE_URL", "\"https://uat.cylinderkhata.app\"" }
    prod { buildConfigField "String", "WEB_BASE_URL", "\"https://app.cylinderkhata.app\"" }
}
```

This removes the "which environment am I even pointed at" failure mode entirely — there's no runtime toggle to get wrong, and both flavors can install side by side on one device (the `uat` suffix gives it a distinct `applicationId`). `AppConfigModule.kt` (a legacy `ReactContextBaseJavaModule` — New Architecture still supports legacy modules via its interop layer, and this doesn't need a TurboModule) exposes the active flavor's `BuildConfig.WEB_BASE_URL`/`BuildConfig.FLAVOR` to JS as `NativeModules.AppConfig`.

**The URLs above are placeholders** — pending confirmation of the real hosted UAT/PROD URLs before a real build targets them.

## 7. Android Platform Requirements

All satisfied by the current RN CLI template defaults, verified rather than assumed:

- New Architecture: `newArchEnabled=true`.
- Target API level 36 (Android 16): `compileSdkVersion=37`, `targetSdkVersion=36`.
- 16 KB native-page-size compliance: `ndkVersion="27.1.12297006"` (NDK r27+ is 16KB-compliant by default).
- `minSdkVersion=24`.

**`AndroidManifest.xml` permissions**: `INTERNET`, `ACCESS_FINE_LOCATION` + `ACCESS_COARSE_LOCATION` (for `LocationSharingToggle`'s geolocation calls inside the WebView, §4), `POST_NOTIFICATIONS` (for push display on Android 13+, §8). Both location and notification permissions are still *requested* at runtime (by the WebView library itself for location, by `registerPush.ts` for notifications) — the manifest entries are a prerequisite for that runtime request to work at all, not a substitute for it.

## 8. Push Notifications

`@react-native-firebase/app` + `@react-native-firebase/messaging` — the community-standard, actively-maintained RN FCM libraries, New-Architecture-compatible. `src/push/registerPush.ts` requests the Android 13+ (API 33) `POST_NOTIFICATIONS` runtime permission, fetches the FCM token via `messaging().getToken()`, and re-sends on `messaging().onTokenRefresh(...)`.

**The shell never registers the token with the backend itself.** It only relays `{type: 'FCM_TOKEN', token}` to the WebView via `webViewRef.current.postMessage(...)`, wired up in `WebViewShell.tsx`'s own effect (buffered until the page is ready to receive it — see §4). The web app (already authenticated, already the thing that owns every other API call) is what actually calls `POST /users/me/device-token` — same "web app owns the API calls" principle as everything else in this design.

**The web side also buffers, independently, for a different gap**: a token can arrive before the user is even logged in (e.g. the app cold-starts to a bare login page, which mounts no portal `AuthWrapper` and therefore no listener at all). `frontend/src/app/providers.tsx` mounts a global, always-on capture (`captureNativeMessagesGlobally` in `utils/nativeBridge.ts`) that persists any arriving token to `localStorage`; whichever portal's `AuthWrapper` mounts later, once actually authenticated, claims it via `takePendingFcmToken()`. See `superpower/2026-09-15-0600-addon-bundling-map-v2-fcm-fix.md` for the full root-cause trace — this was found from a real-device report of the token never reaching the backend.

**Tapping a notification navigates to the same place the in-app bell would have**, whether the app was backgrounded or fully killed. `registerPush.ts` uses `messaging().onNotificationOpenedApp()` (backgrounded) and `messaging().getInitialNotification()` (cold start) — both part of `@react-native-firebase/messaging` already in the project, no `notifee` needed for this: the backend already sends a standard `notification` payload (which is what lets the OS render/tap-detect it at all) plus a `data` payload carrying `notificationId`/`relatedOrder`/`relatedCustomer` (`backend/src/modules/notifications/notifications.service.ts`), and relaying that `data` to the web app as `{type: 'NOTIFICATION_TAPPED', data}` is enough for `frontend/src/hooks/push/useNotificationTapNavigation.ts` to resolve the exact same route `NotificationsBellView` would (`frontend/src/utils/notificationLink.ts`'s `resolveNotificationLink`, shared by both). `notifee` would only earn its keep if this needed custom notification channels/actions/appearance beyond what the OS default renders — revisit if that becomes a real requirement.

**No foreground-notification display library** — deliberately, for the same reason as above. The backend sends FCM messages as a standard "notification" payload (not data-only), so Android's system tray displays it automatically when the app is backgrounded/killed, with zero extra native code. That's the actual re-engagement case push exists for; when the app is foregrounded, the socket layer (web-only, see the real-time architecture doc) already delivers updates live, so a foreground banner isn't needed and skipping it keeps this genuinely minimal.

**`POST_NOTIFICATIONS` must be declared in `AndroidManifest.xml`** (added 2026-09-15), not just requested at runtime — `PermissionsAndroid.request()` for it silently fails on Android 13+ if the manifest doesn't declare it first, which was one cause of "push notifications not coming." The other is real Firebase credentials being in place — still a manual step, see the one-time setup list below / `manualSetup.md`.

**One-time setup required before push actually works** (can't be done from code):
1. In the same Firebase project already used for App Distribution (`deploy.md` §1.3), download `google-services.json` from **Project settings → General** — one file covers both registered Android apps (`com.cylinderkhata.app` / `.uat`); the Google Services Gradle plugin picks the right client entry by `applicationId` at build time.
2. Place it at `android/app/google-services.json`.
3. The plugin (`android/app/build.gradle`, applied at the bottom of the file per Google's own requirement) is conditional on that file existing — a checkout without it still builds everything else normally, just without push.
4. Backend also needs a service-account key (`FIREBASE_SERVICE_ACCOUNT_JSON`, see `backend/.env.example`) — see `backend.md` §19.

## 9. What's Deliberately Not Here Yet

- **Sockets / real-time** — lives entirely in the web app's JS (see the real-time architecture doc); by design, nothing socket-related ever touches this project. The web app's own polling/refetch is the fallback if a socket connection drops.
- **Mail notifications** — a backend-only initiative; nothing here either.
- Any navigation library, state management, or UI kit — there's one screen; adding any of these would be solving a problem this app doesn't have.

## 10. Verification

This project's `tsc --noEmit`, ESLint, and `npm test` (Jest, with `NativeModules.AppConfig`/`react-native-webview`/`AsyncStorage`/`@react-native-firebase/messaging`/`react-native-bootsplash` mocked in `jest.setup.js`) are all clean. Android build/run/device verification (Gradle, `react-native doctor`, `adb`, emulators) is intentionally **not** part of this project's automated checks — that's done manually, on-device, outside this repo's tooling. Push notifications specifically also can't be verified end-to-end without a real `google-services.json` + backend service-account key + physical device — the code path was verified as far as static analysis and mocks allow, not with a real FCM send.
