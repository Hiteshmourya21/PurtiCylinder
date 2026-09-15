# Bug Fixes: Login Persistence, Push Tap-Navigation, Location Permissions, Mobile Dialog/Table UI

**Date**: 2026-09-15

## What was being built or changed

Before starting on the premium modules assessed earlier today (`premiumModules.md`), the user reported six bugs found while using the real Android app + web portals, plus three explicit feature asks bundled with the fixes:

1. Error in "accept request" notification.
2. Login not persisting on the app.
3. Tables cause the whole UI to zoom out on mobile, misplacing popups.
4. Push notifications not arriving.
5. Location not fetching on the app.
6. Bell notification for a pickup request 404s on the user portal.

Plus: store tokens in native app storage and auto-login/refresh to the right dashboard on launch; remember the last-used portal (admin/delivery/user) to open the correct login page; push notifications should deep-link on tap (backgrounded or killed) the same way the in-app bell does, using `notifee` only if actually needed; fix mobile tables and make long forms open full-screen instead of a small popup on the app; add the missing location permission; let a customer update their delivery location when placing an order (with a nudge if they're ordering from somewhere other than their saved address).

## What was found and fixed

### Login not persisting (root cause: wrong-portal root redirect, not a storage bug)
`frontend/src/app/page.tsx` only ever checked `adminTokenStorage` and always redirected to `/admin/*` — a delivery agent or customer opening the bare app/domain with valid tokens under their own `pc_delivery_*`/`pc_user_*` keys got bounced to `/admin/login`, which read as "not logged in." Fixed to check all three portals' token storage.

### Token architecture change (explicit ask)
Previously tokens lived only in the WebView's own `localStorage` (a deliberate original design choice, see `superpower/2026-09-14-2200-...`). Per the user's explicit request, `frontend/src/utils/api/tokenStorage.ts`'s `save()`/`clear()` now also mirror tokens to native via a new `AUTH_TOKENS`/extended `LOGGED_OUT` bridge message (`frontend/src/utils/nativeBridge.ts`, `App/src/bridge/nativeBridge.ts`) — fires on both login and every silent token refresh (both go through `save()`), so no extra call sites needed touching. Native (`App/src/session/tokenStore.ts`) persists per-portal tokens + a `lastUserType` (never cleared on logout) to AsyncStorage. `WebViewShell.tsx` now reads this on mount and either seeds `localStorage` via `injectedJavaScriptBeforeContentLoaded` and opens straight at that portal's dashboard (web's own `AuthWrapper` + axios refresh-interceptor handles a stale access token from there), or opens the remembered portal's login page if no tokens are cached, or falls back to root.

### Push tap-to-navigate (explicit ask — evaluated notifee, didn't need it)
`@react-native-firebase/messaging`'s `onNotificationOpenedApp()` (backgrounded) and `getInitialNotification()` (killed) already provide tap-detection with a `data` payload — no `notifee` dependency needed for this specific requirement (would only earn its keep for custom notification channels/actions, not asked for). `App/src/push/registerPush.ts` relays the tapped notification's `data` to the web app as `NOTIFICATION_TAPPED`; a new shared `frontend/src/utils/notificationLink.ts` (`resolveNotificationLink`) is used by both the existing bell (`NotificationsBellView.tsx`, refactored to call it instead of its own inline `linkFor`) and a new `frontend/src/hooks/push/useNotificationTapNavigation.ts`, wired into all three portal `AuthWrapper`s — so a tapped push always lands on the exact same route the bell would have used. Backend (`notifications.service.ts`) now also includes `relatedCustomer` (previously only `relatedOrder`) and `type` in the FCM `data` payload so tap-resolution has everything `resolveNotificationLink` needs.

### Bell notification 404 on pickup request (root cause, same family as the above)
`PICKUP_REQUESTED`/`PICKUP_APPROVED`/`PICKUP_REJECTED` notifications only ever set `relatedCustomer` (never `relatedOrder`). The old `linkFor` unconditionally built `${basePath}/customers/${id}` — but only `/admin` has a customer-detail route; `/user` and `/delivery` don't, hence the 404. `resolveNotificationLink` now only builds that link for `/admin`, falls back to the portal dashboard on `/user`, and returns no link (non-clickable) on `/delivery`.

### Push notifications not coming / location not fetching (root cause: two missing pieces, both code-level)
`AndroidManifest.xml` declared only `INTERNET` — no `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION` (Android silently no-ops a runtime location request without these) and no `POST_NOTIFICATIONS` (same silent-no-op problem for Android 13+ push permission requests). Both added. Separately, `WebViewShell.tsx` never set `geolocationEnabled` on the `WebView` (react-native-webview defaults it to `false`) — so `navigator.geolocation` calls inside the WebView (`LocationSharingToggle`) could never have worked at all, permission or not. Added `geolocationEnabled`; confirmed via the library's Android source that it handles the runtime permission prompt itself once the manifest entry exists, no JS-side prompt hook needed (none exists in this `react-native-webview` version). Push still also needs real Firebase credentials + a physical device to verify end-to-end — unchanged, tracked in `manualSetup.md`.

### Mobile "zoomed out" UI / mispositioned popups (root cause: no viewport meta tag)
`app/layout.tsx` had no `viewport` export. Without one, Android WebView falls back to a legacy ~980px "wide viewport" heuristic the moment anything (most likely a wide table) pushes layout width past the device — the whole page renders zoomed out to fit, and every `position: fixed` element (dialogs included) gets positioned against that wrong viewport. Added an explicit `viewport = { width: "device-width", initialScale: 1 }` export. Tables themselves were already correctly wrapped in `overflow-x-auto` (`components/ui/table.tsx`) — that wasn't the bug.

### Long forms should open full-screen on mobile (explicit ask)
`components/ui/dialog.tsx`'s `DialogContent` is now mobile-first full-screen (`fixed inset-0 h-dvh`, scrollable) and only becomes the original small centered modal at the `sm:` breakpoint and up — a single shared-component change covers every dialog in the app (`AssignAgentDialog`, `CreateWarehouseDialog`, `PlanFormDialog`, etc.) without touching each call site. `DialogFooter`'s corner rounding made conditional on `sm:` to match (it was unconditionally rounded, which looked odd against a square full-bleed mobile sheet).

### Customer delivery-location option (explicit ask)
Found `PATCH /users/me` (`UpdateSelfDto`) already accepts an optional `location: {lat, lng}` field end-to-end (service + repository already wired) — it just had no frontend UI calling it with a location. Added `DeliveryLocationNotice.tsx` to the order-placement screen (`OrderCylindersForm.tsx`): shows a nudge to update the saved location if ordering from somewhere else (a restaurant, etc.), with a one-shot "Update my location" button (`getCurrentPosition`, not the continuous `watchPosition` delivery agents use — this is a set-once destination, matching the existing `User.location` field's own doc comment). Also found (and deliberately did NOT use) a separate unused `setOwnDestination`/`setDestination` service+repository method with no controller route at all — dead code from an earlier, apparently abandoned attempt at the same feature, superseded by folding `location` into the generic self-update DTO; left it alone rather than wiring up a second, duplicate path.

### Not resolved
**Bug #1 ("error in accept request notification") — could not be pinned down with confidence.** Investigated the two strongest candidates (pickup-request approve/decline in `PickupRequestsService.respond()`, and order delivery confirmation in `OrdersService.verifyCustomer()`) — both read as logically sound, and every mutation in the app already surfaces `error.message` via a global `onError` toast (`hooks/utilities/useApiMutation.ts`), so a silent failure is unlikely to be the explanation. Flagged back to the user for the exact error text/screenshot next time it happens rather than guessing further.

## Verification performed

- Backend: `tsc --noEmit` clean; targeted `eslint` on touched files clean (repo-wide `eslint` run surfaces thousands of pre-existing CRLF `prettier/prettier` errors across files never touched this session — confirmed via `git diff --stat` showing zero line-ending churn in an edited file — a known pre-existing Windows-checkout issue per earlier sessions, not introduced here).
- Frontend: `tsc --noEmit` clean; `eslint` clean on every touched file (the six pre-existing errors it did surface are all in files this session never edited).
- App (RN): `tsc --noEmit` clean, `eslint src` clean, `npm test` (Jest) passing.
- No on-device verification performed for any of this (login persistence, push tap-navigation, geolocation permission, mobile dialog rendering) — all of it needs a real Android build/install, which is the user's own step per established convention (`App/deploy.md`, prior sessions' "device build/run is done manually" note). Static analysis + typecheck/lint only.

## Remaining work

- User should rebuild and test the app: login persistence across a cold restart on each portal, push-notification tap navigation, location sharing toggle, and long-form dialogs on an actual device/emulator.
- Bug #1 needs a repro (exact error text or screenshot) before it can be diagnosed further.
- `App/app.md` updated to reflect the new token-bridge architecture (§4/§5/§8) and the new manifest permissions (§7) — read that before touching the shell again.
