# Push Notifications Never Working — Root Cause Found and Fixed

**Date**: 2026-09-16

## What was being debugged

User reported no push notifications ever arrive on a real device, and could find zero `POST /users/me/device-token` log entries on Railway. Asked for a multi-agent debug-and-fix pass.

## Investigation

Direct query against the production MongoDB Atlas cluster (via manually-resolved shard hosts — this sandbox's `dns` module can't do SRV/TXT lookups over UDP, but `dns.lookup`/HTTPS works, so DNS-over-HTTPS was used to resolve `_mongodb._tcp.cluster0.wq2dn.mongodb.net` and connect with an explicit non-SRV connection string) confirmed: the `purticylinder` (production) database's `users` collection has **zero documents with a `deviceTokens` field at all**, on either of the 2 real production users. `purticylinder_dev` (local dev, seeded test data) has the field on 10 users but all empty arrays. This proved the registration call has never landed successfully in production — not a send-side failure.

Three parallel agents traced each layer (native RN token capture, web bridge/hook, backend endpoint/FCM config):

- **Native side**: wiring is correct and unconditional (`WebViewShell.tsx` always calls `registerPush()` on mount). Two issues found: a bare `catch {}` swallowed all Firebase init failures with zero logging, and `google-services.json` is gitignored (`App/.gitignore`) and has never been committed — so whatever build produced the installed APK has no guarantee of having real Firebase config (flagged as an open risk in `manualSetup.md` already).
- **Web bridge — the actual root cause**: `frontend/src/utils/nativeBridge.ts`'s `onNativeMessage()` registered its listener with `window.addEventListener("message", ...)`. Verified directly in the installed `react-native-webview` package source (`RNCWebViewManagerImpl.kt` and `RNCWebViewManager.java`, both old and new architecture) that Android's WebView dispatches native→web `postMessage()` on **`document`**, not `window`. A `window`-only listener never fires — no error, just silence. This broke **every** native→web message (`FCM_TOKEN` and `NOTIFICATION_TAPPED`), on every device, since the bridge was first built — independent of the earlier cold-start timing fix from `2026-09-15-0600-addon-bundling-map-v2-fcm-fix.md` (that fix is real and needed, but was fixing a bug two layers away from the actual blocker).
- **Backend**: no bug in the registration endpoint itself (route, guard, DTO, repository method all correct). Confirmed `cylinder-khata-fcm.json` is gitignored (`*firebase*.json` in `backend/.gitignore`) so Railway's deploy doesn't have the file — if `FIREBASE_SERVICE_ACCOUNT_JSON` on Railway is still set to the bare filename (copied from local `.env`) rather than the full inline JSON, `FcmPushProvider`'s constructor throws synchronously during Nest's DI bootstrap, which would crash-loop the whole app — not observed (app is clearly running), so this is likely either unset (silent no-op via `NoopPushProvider`) or already correct, but unconfirmed without checking Railway directly. Also confirmed **zero logging existed anywhere in the push path** — no access-log middleware in `main.ts`, no `Logger` calls on the device-token route — so "no logs on Railway" was uninformative either way, not evidence the request never arrived.

## Fixes applied

1. **`frontend/src/utils/nativeBridge.ts`** (the real fix): `onNativeMessage()` now registers the listener on both `document` (what Android actually uses) and `window` (defensive, in case of a future iOS build or a library version change). Comment updated to state the verified mechanism instead of the mistaken premise the file was built on.
2. **`App/src/push/registerPush.ts`**: replaced the silent `catch {}` with logged `console.warn` calls (still never throws/crashes — same "must never crash the app" discipline, just no longer invisible). Also wrapped the previously-unguarded synchronous `messaging().onTokenRefresh`/`onNotificationOpenedApp` calls in their own try/catch, since `messaging()` itself throws synchronously if Firebase was never initialized (e.g. missing `google-services.json` at build time) — this was previously uncaught.
3. **Backend logging** (`users.service.ts`, `push.service.ts`, `push.module.ts`): added `Logger` calls — device-token registration now logs on every call, `PushService.sendToUser` logs a send summary (token count, pruned count) and a debug line when a user has no tokens, and `PushModule`'s factory logs at boot which provider (`FcmPushProvider` vs `NoopPushProvider`) was selected. None of this changes behavior — purely closes the "no logs on Railway" observability gap so a future issue in this path is diagnosable from Railway's logs alone.

## Verification performed

- Backend: `tsc --noEmit` clean. `eslint` on touched files clean except pre-existing CRLF-only warnings across the whole file (confirmed via `git diff --stat` showing only the small real content diff — not introduced by this session, matches the same false-positive pattern noted in prior sessions).
- Frontend: `tsc --noEmit` and `eslint` clean on the touched file.
- App: `tsc --noEmit` and `eslint` clean on the touched file.
- **Not verified**: no real device available in this environment. The `document`-listener fix is verified by reading the installed `react-native-webview` native source directly (not guessed), which is about as strong as evidence gets without a live device, but the user should retest the full flow on a real device to confirm push notifications now actually arrive.

## Remaining open items for the user

- **Retest on a real device.** This should be the actual fix — please confirm the device-token POST now shows up (in Railway logs, thanks to the new logging) and that a triggered notification (e.g. an order event) produces a real push.
- **Confirm Railway's `FIREBASE_SERVICE_ACCOUNT_JSON`** is set to the full inline JSON content of the service-account key (not the bare filename `cylinder-khata-fcm.json`, which only resolves locally where the file exists on disk). The new boot-time log line (`PushModule`) will show which provider is active on next deploy.
- **Confirm the actual build pipeline places a real `google-services.json`** into `App/android/app/` before building the APK/AAB — it's gitignored (correctly, since it's effectively a credential), but that means it has to be supplied out-of-band by whatever process builds the production app. If it's missing, `registerPush.ts`'s new logging will now show a warning in `adb logcat`/Metro instead of failing silently.
