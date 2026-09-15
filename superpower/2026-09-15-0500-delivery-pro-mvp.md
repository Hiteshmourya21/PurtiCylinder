# Delivery Pro — MVP

**Date**: 2026-09-15

## What was being built

The user's own reduced-scope MVP spec for the first premium module, building on the earlier `premiumModules.md` assessment but deliberately narrower: customer coordinates, assisted (not automatic) order assignment, a "nearest drop" proximity view for delivery agents, and a Google Maps Navigate handoff — explicitly **no** route optimization, no paid routing/geocoding API, "zero additional infrastructure or paid API cost." Gated behind a new `deliveryPro` add-on, separate from (but compatible with) the existing `liveTracking` add-on.

## What was implemented

### Backend
- **`common/utils/geo.util.ts`** (new): extracted `haversineKm` from a private function at the bottom of `orders.service.ts` (it had one other caller already, `getNearbyOrders`) so the new assignment/proximity code could reuse it without duplicating the formula. Added `sortByDistanceKm()`, a small null-safe distance-sort helper, and refactored `getNearbyOrders` to use it too.
- **`modules/orders/services/agent-suggestion.service.ts`** (new): `AgentSuggestionService.rank()` — a deliberately isolated, DI-injectable scoring module (distance + `activeOrderCount * 1.5km-equivalent` + an unavailable-agent penalty), so a smarter Phase-2 strategy can later replace just this one function without touching how the input data gets gathered. Advisory only — always returns a ranked list, never assigns anything itself.
- **`OrdersService.getAssignmentSuggestions(agencyId, orderId)`**: gathers every active delivery agent + their current active-order count/cylinders-assigned/current active delivery (via a new repository method, see below) and the order's customer location, then calls `AgentSuggestionService.rank()`. `GET /orders/:id/assignment-suggestions`, admin-only.
- **`OrdersService.getActiveOrdersByProximity(agencyId, agentId)`**: the agent's own active orders (assigned/pickedup/in-transit/partial-delivery), distance-sorted from their current location. `GET /delivery/active-by-proximity`, delivery-agent-only. Mirrors `getNearbyOrders`'s shape/sort exactly, but active-not-yet-delivered-and-assigned-to-me instead of unassigned-and-nearby.
- **`OrderRepository.listActiveForAgents(agencyId, agentIds)`** (new): one query for a list of agent ids, used both ways — all candidate agents at once for assignment-suggestions (grouped by agent in the service layer, avoiding N+1), or `[myAgentId]` alone for nearest-drop.
- **Gating**: both new endpoints call a private `assertDeliveryProEnabled()` (same `hasFeature()` pattern as `liveTracking`/`whiteLabel`), throwing `DELIVERY_PRO_NOT_ON_PLAN`. `DeliveryController.updateLocation` (`PATCH /delivery/location`) now accepts **either** `liveTracking` **or** `deliveryPro` — a Delivery-Pro-only agency (no standalone live-map add-on) still needs the write path Delivery Pro's own features depend on.
- **Customer coordinates**: `User.location` already existed end-to-end via `PATCH /users/me` (self-service) — just needed a UI. Admin-side creation was missing the field: added `location?` to `CreateUserDto`, `CreateTenantUserData` (repository interface), and the Mongoose `createTenantUser()` impl. `PATCH /users/:id` (admin editing) already supported it via `UpdateUserDto` — no backend change needed there, only a frontend gap (no edit-customer form exists at all yet, for any field — not something this session built).

### Frontend
- **`components/LocationPickerMap.tsx` + `LocationPickerMapInner.tsx`** (new, shared): click-or-drag-to-place pin on an OpenStreetMap/Leaflet map (same free-tile pattern as the existing `AgentsMapInner`, including its default-marker-icon bundler workaround), plus a "use my current location" GPS button. Zero paid geocoding — satisfies "enter the address or pick from map" without a Google Places/Geocoding API key. Used in: `DeliveryLocationNotice.tsx` (customer, order-placement screen — replaced the earlier GPS-only one-shot button from the previous bug-fix session with this richer picker) and `CreateTenantUserDialog.tsx` (admin, consumer-role creation only).
- **`components/NavigateButton.tsx`** (new, shared): `https://www.google.com/maps/dir/?api=1&destination=lat,lng` — the free Maps URL scheme, not the Directions API, no API key. Renders nothing if no destination. Added to: delivery order list rows, delivery order detail, admin order detail, and `NearestDropCard`.
- **`module/orders/component/AssignAgentDialog.tsx`**: now shows a ranked suggestions panel (star for the top pick, distance/active-orders/cylinders-assigned per agent, one-click Assign) above the original plain agent `<Select>`, which stays as both the always-available manual-override path and the automatic fallback when the suggestions query errors (add-on off) — admin always makes the final call, nothing here auto-assigns.
- **`module/deliveryPortal/component/NearestDropCard.tsx`** (new): the top suggestion shown prominently with its own Navigate button, the rest as a compact ranked list each with an icon-only Navigate button. Wired into `DeliveryOrdersList.tsx`, gated behind `features.deliveryPro` so it never fires the request when the add-on is off.
- **Mandatory location sharing**: `useDeliveryLocationSharing(allowed, mandatory)` gained a second parameter — when `mandatory` (Delivery Pro is on), sharing auto-enables on login, ignores the stored on/off preference, and a failed geolocation attempt no longer flips it back off (only toasts why) since the *intent* must stay "on" per the spec ("delivery agent must enable location all the time when logged in"). `LocationSharingToggle.tsx` renders a status badge instead of a switch in this mode. Plain `liveTracking` (without `deliveryPro`) is untouched — still the original opt-in switch.
- **`addOnFeatureKeys.ts`**: added `deliveryPro` so the utility portal's already-generic add-on CRUD/assignment UI can create and assign it with zero other changes.

### Documentation
- `featureGating.md`: new `deliveryPro` section following the established "What it should do / Enforced frontend / Enforced backend" shape.
- `premiumModules.md`: Delivery Pro's feature-matrix rows updated — the MVP items marked Existing, route optimization explicitly flagged as still out of scope.

## Decisions made

- **Scoring lives in its own injectable service**, not inline in `OrdersService`, specifically so "Future-Proof Architecture" (the user's own §6) is real rather than aspirational — swapping in workload-balancing/zone-aware/traffic-aware scoring later means replacing one `score()` method, not re-threading data-gathering code.
- **The manual agent picker in `AssignAgentDialog` was kept, not replaced** — suggestions render above it. This makes the fallback-when-not-entitled behavior free (a failed suggestions fetch just leaves the picker as the only visible option, no explicit "upgrade" messaging needed) and matches the spec's explicit "assisted, not automatic" framing.
- **`deliveryPro` and `liveTracking` are separate add-on rows, not one subsuming the other** — an agency can have either, both, or neither; the one shared dependency (the location-write endpoint) accepts either. Avoids a breaking migration for agencies already on standalone `liveTracking`, per the reasoning already laid out in `premiumModules.md` §9 before this session started.
- **No new customer-edit-profile admin form was built** to let admins update an *existing* customer's coordinates — creation-time entry (admin) and self-service (customer) were judged sufficient for the MVP, and building a general profile-edit form is a bigger, unrelated scope expansion (no such form exists for any customer field today). Flagged as a known gap in `featureGating.md` instead of built speculatively.
- **`sortByDistanceKm` extracted alongside `haversineKm`** rather than leaving `getActiveOrdersByProximity` with its own copy-pasted sort — both `getNearbyOrders` and the new method needed the exact same null-safe "unknown distance sorts last" logic.

## Verification performed

- Backend: `tsc --noEmit` clean.
- Frontend: `tsc --noEmit` clean; `eslint` clean on every file touched this session (one pre-existing `react-hooks/set-state-in-effect` warning in `useDeliveryLocationSharing.ts` was confirmed pre-existing via `git stash` — present on the original file before this session touched it, not a regression).
- No live/on-device testing — no test agency with the `deliveryPro` add-on assigned, no real device to verify the map picker, Navigate handoff, or mandatory-location-sharing behavior end-to-end. Static analysis + typecheck/lint only.

## Remaining work

- User should assign the `deliveryPro` add-on to a test agency via the utility portal and manually verify: creating a customer with a map-picked location, the assignment-suggestions panel showing real distances, nearest-drop ordering on the delivery portal, the Navigate button actually opening Google Maps (web and the Android app), and that location sharing auto-starts (and can't be turned off) for a delivery agent once the add-on is on.
- Admin-side editing of an *existing* customer's location has no UI yet — only creation-time and customer self-service. Worth a small dedicated fix if it turns out to matter in practice.
- Everything in `premiumModules.md`'s fuller Delivery Pro P1 list (ops dashboard, SLA/delay detection, priority deliveries) is still unbuilt — this MVP was deliberately narrower, per the user's own reduced spec.
