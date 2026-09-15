# Add-on Bundling, Live Tracking Map v2, FCM Token Registration Fix

**Date**: 2026-09-15

## What was being built

Three separate items from the same round of user feedback after Delivery Pro's MVP:
1. Add-ons shouldn't have to be sold one feature at a time — buying "Delivery Pro" should include Live Tracking automatically, with the utility portal letting an operator toggle which features a given add-on bundles together.
2. The live-tracking map needed real visual differentiation between agents and destinations (not just same-shaped colored dots) plus the ability to click an agent, see their full delivery queue, and switch which route is drawn — all client-side, no new paid API.
3. A real-device bug report: FCM permission was granted and the app tested, but no `POST /users/me/device-token` call ever showed up in the backend's (Railway) network logs.

## What was implemented

### Add-on bundling (backend + frontend)
- `AddOn.feature: string` → `AddOn.features: string[]`, with the old `feature` field kept (deprecated, nullable) purely so add-ons created before this change keep resolving — no migration script needed. Two independent normalization points, since the agency-config read path (`.populate('activeAddOns.addOn')`) bypasses the add-on repository entirely: `AgenciesService.resolveFeaturesWithAddOns`/`addOnFeatureKeys()` (agency-config resolution) and `MongooseAddOnRepository`'s own normalize-on-read (utility portal CRUD). See `featureGating.md`'s new "Add-ons can now bundle multiple features" section for the full backward-compat writeup.
- `UpsertAddOnDto.feature` → `features: string[]` (`@IsArray() @ArrayMinSize(1)`).
- Frontend: `AddOnFormDialog.tsx`'s single "Feature Unlocked" `<Select>` replaced with a checkbox grid over `KNOWN_ADDON_FEATURE_KEYS`; `AddOnsTable.tsx` shows each add-on's features as a row of badges instead of one label.
- Live-verified end-to-end: updated the agency's real "Delivery Pro" add-on (created by the user, pre-existing single-`feature` shape) to `features: ["deliveryPro", "liveTracking"]` via the new PATCH shape, then confirmed `GET /agency/configuration` resolves both `deliveryPro: true` and `liveTracking: true` from that one add-on — and that the "Live Tracking" nav item appears in the admin portal as a result, with zero other changes.

### Live tracking map v2 (`AgentsMapInner.tsx`, `LiveTrackingMap.tsx`)
- Genuinely different marker **shapes**, not just colors: agents are a rounded-square divIcon with a truck emoji; destinations are a proper SVG map-pin (teardrop), colored red (active), gray (pending, queued-not-shown-by-default), or amber (explicitly selected via drill-down). Zero new dependencies — inline SVG/emoji, same free OSM tiles as before.
- Clicking an agent (map marker or sidebar row) selects them: the map `flyTo`s their location (new `FlyTo` helper using `useMap()`, mirrors the `RecenterOnChange` pattern from `LocationPickerMapInner`), the sidebar switches to a drill-down view showing every order in their queue (not just the active one), and clicking a different order in that list redraws the route to it (dashed, since it's a preview of a not-yet-active delivery) instead of the active one (solid). An "X" clears the selection back to the fleet overview.
- Non-selected agents keep the original behavior unchanged (their active delivery's route only) — selection only changes what's shown for the one agent being drilled into, keeping the default view uncluttered.
- **Bug caught by live verification, fixed same session**: the first version made every default-overview destination pin amber (the "selected" color) instead of red, because the "should this get a route line" condition and the "should this get the amber highlight" condition were the same boolean (`isChosenRoute`) — the active order is *always* "chosen" in the non-drill-down view, so it always looked "selected" even with nothing clicked. Split into two separate conditions (`isChosenRoute` for the route line, `isExplicitlySelected` for the amber pin, the latter requiring both `isSelectedAgent` and *not* being the already-red active order) so the amber highlight is reserved for an actual click.

### FCM device-token registration timing bug
Root cause, found by tracing the message path rather than guessing: `useDeviceTokenRegistration` only mounts inside a portal's `AuthWrapper`, which itself only renders once authenticated — but `WEB_BASE_URL`/`WebViewShell`'s cold-start can land on a bare login page (no cached session) where no `AuthWrapper`, and therefore no listener, exists at all. An FCM token arriving from native during that window was posted via `window.postMessage` to nobody — `addEventListener('message', ...)` only catches events fired *after* it's attached, and nothing buffered the message past that gap. This is a pre-existing architectural gap, not something introduced by this session's earlier token-bridge work, but the earlier `onLoadEnd`-based native-side buffering (see `2026-09-15-0400-bug-fixes-...`) didn't fix it either, since the problem is on the *web* side (no listener to flush into), not the native side.

Fix: a global, always-mounted capture (`captureNativeMessagesGlobally()` in `nativeBridge.ts`, wired into `app/providers.tsx` — which wraps every page including login, unconditionally) persists any arriving `FCM_TOKEN` to `localStorage` (survives the route change from `/admin/login` to `/admin/dashboard`, unlike React state scoped to a layout that gets torn down). `useDeviceTokenRegistration` claims (`takePendingFcmToken()`) and registers it the moment it actually mounts with `enabled: true`. Covers both orderings — token arrives before login, or after.

**Not fully diagnosed**: this fixes the specific timing gap traced through the code, but the user's device test could also be hitting a separate cause (e.g. Firebase config not actually live on that build — see `manualSetup.md`). No way to confirm which from here without the user retesting.

## Decisions made

- **No migration script for the add-on schema change** — two independent read-time fallbacks instead, since this is a low-volume collection (a handful of add-on rows, not user data) and the fallback logic is small and easy to remove later once every row has been re-saved.
- **Selection state for the map is plain component state, not URL/query-string** — the map is a single-page operational view an admin dips in and out of, not something that needs to survive a reload or be shareable as a link.
- **Kept the non-selected-agent behavior byte-for-byte identical** (single active-order route only) rather than showing every agent's full queue by default — explicitly chosen to avoid a screen full of crossing lines for a fleet of any real size; drill-down is opt-in per agent.

## Verification performed

- Backend: `tsc --noEmit` and `nest build` both clean.
- Frontend: `tsc --noEmit` clean; `eslint` clean on every file touched this session.
- Live end-to-end via the Claude-in-Chrome browser extension against a real local dev instance (backend + Mongo, frontend dev server) using a freshly self-registered test agency (`verify-admin@test.local`) rather than guessed/shared credentials:
  - Created a customer with a map-picked location (`LocationPickerMap` click-to-place confirmed working, including recentering the map).
  - Created a delivery agent, assigned the real "Delivery Pro" add-on to the test agency via the utility portal UI (multi-select checkbox form).
  - Opened `AssignAgentDialog` on a real pending order — confirmed the ranked-suggestion panel renders exactly per the product spec's own mockup (⭐ star, distance, active-order count, one-click Assign) and that clicking Assign actually assigns the order.
  - Drove the order through pickup → in-transit via direct API calls (as the agent), then confirmed the live-tracking map renders the new truck/pin icon shapes correctly, the default overview shows the active route in red (after catching and fixing the amber-by-default bug above), and clicking the agent flies the map in and switches the sidebar to per-order drill-down.
- **Not verified**: the FCM fix specifically — no real device available in this environment; verified only by tracing the message-passing code, not by reproducing the original bug and confirming it's gone.
- **Environment note**: the local backend dev server (`nest start --watch`) was found silently serving stale compiled code partway through this session despite `dist/` being up to date on disk — a clean restart fixed it. Worth remembering if a future session's local testing produces results that don't match what the source code clearly says it should do: restart the dev server before assuming there's a real bug.

## Remaining work

- User should retest the FCM token flow on a real device against this fix.
- The two backward-compat fallbacks for `AddOn.features` (repository normalize + `AgenciesService.addOnFeatureKeys`) can be deleted once every add-on row has been re-saved through the utility portal at least once (confirm via `db.addons.find({features: {$exists: false}})` returning nothing, or equivalent).
- Live tracking map's multi-order drill-down was only verified with a single order in an agent's queue (only one test order existed) — the "switch between routes" interaction itself wasn't exercised with more than one order, only reasoned through in code review.
