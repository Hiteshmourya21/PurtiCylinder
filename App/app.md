# CylinderKhata Android Shell — Architecture

_Last documented: 2026-09-14. This reflects the codebase as it exists today._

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
      sessionStore.ts              AsyncStorage-backed session marker (not tokens)
    bridge/
      nativeBridge.ts              parses WebView → native postMessage protocol
    screens/
      WebViewShell.tsx             the one screen: full-bleed WebView + back-button handling
  jest.config.js, jest.setup.js    native-module mocks for `npm test`
```

## 4. The WebView Shell

`WebViewShell.tsx` renders a full-screen `WebView` pointed at `WEB_BASE_URL` (root `/`) — the web app's own existing per-portal redirect logic (reads `localStorage`, see `frontend.md` §9) decides where to land, so the shell has no routing logic of its own.

- **Hardware back button**: `BackHandler` delegates to `webViewRef.current.goBack()` while the WebView has history to go back through; falls through to the OS default (exit) once there's nowhere left to go.
- **Loading state**: a simple `ActivityIndicator` overlay shown until `onLoadEnd` fires.
- **WebView config**: `javaScriptEnabled`, `domStorageEnabled`, `sharedCookiesEnabled` — the web app's login/session/token-refresh logic runs entirely inside the WebView, unchanged from a real browser tab.
- **Typing note**: `react-native-webview`'s own type declarations (`class WebView<P = undefined>`) collapse to `never` when used as a JSX tag without an explicit generic, because `WebViewProps & undefined` is `never`. Both the `useRef<WebView<object>>` and the `<WebView<object> ...>` JSX tag explicitly instantiate the generic to work around this upstream typing quirk — purely a compile-time fix, no runtime effect.

## 5. Native ↔ Web Bridge

A small typed JSON protocol carried over `window.ReactNativeWebView.postMessage(...)` (web → native only, for now):

```ts
type NativeBridgeMessage =
  | { type: 'AUTH_STATE'; userId: string; role: string; agencyId: string | null }
  | { type: 'LOGGED_OUT' };
```

- Web side: `frontend/src/utils/nativeBridge.ts` — `notifyNative(...)` is a no-op outside the WebView (zero effect on desktop browser tabs). Called from each portal's login success handler and each shell's `handleLogout()`.
- Native side: `src/bridge/nativeBridge.ts`'s `handleBridgeMessage()` parses the message and writes/clears the AsyncStorage session marker (`src/session/sessionStore.ts`) accordingly.

**The marker is not the auth token.** Actual access/refresh tokens stay exactly where they've always been — the WebView's own `localStorage` — because the backend already returns them in the JSON response body specifically so this works with zero WebView-side changes. The native marker exists only so native code can eventually make UX decisions (splash routing, push-topic subscription) without waiting on the WebView to boot. Native → web messages (e.g. a forced-logout push) are out of scope until push notifications exist.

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

## 8. Push Notifications

`@react-native-firebase/app` + `@react-native-firebase/messaging` — the community-standard, actively-maintained RN FCM libraries, New-Architecture-compatible. `src/push/registerPush.ts` requests the Android 13+ (API 33) `POST_NOTIFICATIONS` runtime permission, fetches the FCM token via `messaging().getToken()`, and re-sends on `messaging().onTokenRefresh(...)`.

**The shell never registers the token with the backend itself.** It only relays `{type: 'FCM_TOKEN', token}` to the WebView via `webViewRef.current.postMessage(...)` — the one native→web direction of the bridge (§5's `AUTH_STATE`/`LOGGED_OUT` are web→native; this is the reverse), wired up in `WebViewShell.tsx`'s own effect. The web app (already authenticated, already the thing that owns every other API call) is what actually calls `POST /users/me/device-token` — same "web app owns the API calls" principle as everything else in this design.

**No foreground-notification display library** (e.g. `notifee`) — deliberately. The backend sends FCM messages as a standard "notification" payload (not data-only), so Android's system tray displays it automatically when the app is backgrounded/killed, with zero extra native code. That's the actual re-engagement case push exists for; when the app is foregrounded, the socket layer (web-only, see the real-time architecture doc) already delivers updates live, so a foreground banner isn't needed and skipping it keeps this genuinely minimal.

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
