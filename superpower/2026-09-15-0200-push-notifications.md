# Push Notifications (FCM)

**Date**: 2026-09-15

## What was being built or changed

Second of the two "core module and setup" pieces after real-time sockets and mail — the last item before the user moves to monetization features. Push notifications for the Android shell, covering **every** existing notification type (confirmed via `AskUserQuestion`: not just the originally-named low-stock/pickup-confirmation triggers) by reusing the same `NotificationsService.create()` choke point the socket layer already hooks into.

## What was implemented

### Backend (`backend/src/common/push/`)
- `PushProvider` interface + DI token, mirroring `common/mail/`'s shape: `FcmPushProvider` (real implementation, `firebase-admin` SDK) and `NoopPushProvider` (default when `FIREBASE_SERVICE_ACCOUNT_JSON` isn't set — same safe-default role `ConsoleMailProvider` plays for mail).
- `NotificationsService.create()` gained a third line — after the persist and the socket emit — sending a push built from the notification's own already-generated `title`/`message`. Zero per-type wiring; every notification type (order events, udhar, low stock, pickup requests, everything) gets push for free.
- `User.deviceTokens: string[]` (a set — one account, multiple devices), `POST /users/me/device-token` (idempotent), `FcmPushProvider` prunes tokens FCM reports as permanently dead via `sendEachForMulticast`'s per-token error codes (not transient errors — those are left alone).

### RN shell (`App/`)
- `@react-native-firebase/app` + `@react-native-firebase/messaging`.
- `src/push/registerPush.ts`: requests Android 13+ `POST_NOTIFICATIONS` permission, gets the FCM token, re-sends on refresh — relayed to the WebView via `postMessage`, never called against the backend directly (the shell doesn't own API calls, the web app does — same principle as the rest of this architecture).
- `android/build.gradle` + `android/app/build.gradle`: Google Services Gradle plugin, applied **conditionally** on `google-services.json` existing, so a checkout without real Firebase credentials still builds everything else normally.
- Deliberately no foreground-notification display library (`notifee` etc.) — a standard FCM "notification" payload already gets system-tray display for free when backgrounded/killed, which is the actual re-engagement case push exists for; foregrounded, the socket layer already covers live updates.

### Web app (`frontend/`)
- `nativeBridge.ts` gained the one native→web direction: a `window.addEventListener('message', ...)` listener (react-native-webview's documented mechanism) parsing `{type: 'FCM_TOKEN', token}`.
- New shared hook `useDeviceTokenRegistration`, wired into all three `AuthWrapper`s alongside the existing `useRealtimeInvalidation` call, each using its own portal's device-token mutation hook.

## Problems encountered / decisions made

- **Per-flavor vs. single Firebase config file**: the plan assumed `google-services.json` would be placed per-flavor (`src/uat/`, `src/prod/`), but since both flavors are two Android apps already registered under the *same* Firebase project (per `deploy.md` §1.3), a single root `android/app/google-services.json` covering both is simpler — the Google Services plugin picks the right client entry by `applicationId` at build time. Caught this before writing the setup docs, not after.
- **The Google Services plugin hard-fails the entire build if applied with no `google-services.json` present** — would have broken every existing build variant for the user (who is actively testing deploys) the moment this landed. Fixed by wrapping `apply plugin: "com.google.gms.google-services"` in a file-existence check, applied at the bottom of `app/build.gradle` per Google's own documented requirement.
- **Two more CRLF/eslint-fix false positives**, same as the mail and socket sessions — reverted the files with zero real `git diff --stat` output, kept the ones with actual content changes.
- **`react-native-bootsplash` (added by the user, outside this session) had no Jest mock**, which meant `npm test` was already broken before this session's changes touched the same import chain (`WebViewShell.tsx` imports it). Not something I introduced, but it now blocked verification of code I *was* changing, so fixed it with the same one-line-mock treatment as `react-native-webview`/`AsyncStorage`/`@react-native-firebase/messaging`.

## Tests/build/verification performed

- Backend: `tsc --noEmit` + `nest build` clean. Live end-to-end on a standalone instance (port 5100, stopped afterward): registered a device token, placed an order (triggers a notification), confirmed the full persist → socket-emit → push pipeline ran without throwing — the `NoopPushProvider`'s debug log showed the correct title/body and token count. The real `FcmPushProvider` path is implemented and typechecked but **not verified with an actual FCM send** — no real Firebase project/service-account/device available; stated explicitly rather than assumed.
- RN shell (`App/`): `tsc --noEmit`, ESLint, and `npm test` (Jest) all clean, with new mocks for `@react-native-firebase/messaging` and `react-native-bootsplash` added to `jest.setup.js`.
- Frontend: `tsc --noEmit` and ESLint clean on all touched files.
- No on-device push-notification test was performed or claimed — that requires the user's own `google-services.json` + backend service-account key + physical device, documented as manual setup in `App/app.md` §8.
