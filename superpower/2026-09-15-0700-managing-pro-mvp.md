# Managing Pro — MVP (Attendance + Targets)

**Date**: 2026-09-15

## What was being built

The next premium module, picked by the assistant per the user's explicit constraint ("pick from the rest that does NOT require cost right now") — Communication Pro's core value (WhatsApp) needs a paid BSP/Meta account, so Managing Pro (attendance, performance, targets — fully self-contained, zero external cost) went next instead, per the original `premiumModules.md` phase order. Scoped to the smallest useful version: delivery-agent clock-in/out and a generic, configurable target/achievement model — explicitly not the fuller attendance vision (late/absent/leave classification, shifts, overtime) or incentive engine from the product brief.

## What was implemented

### Backend — two new modules, gated behind a new `managingPro` add-on
- **`modules/attendance/`**: `AttendanceRecord` schema (one doc per clock-in/out cycle, `clockOutAt: null` while open). `AttendanceService.clockIn`/`clockOut` refuse a second open record per user; `workingMinutes` computed once at clock-out. Location capture is best-effort/opt-in on both ends (frontend never blocks the punch if geolocation fails; backend just stores whatever `{lat,lng}` it's given, `null` otherwise) — deliberately not the continuous live-tracking watch, a single point per punch. `GET /attendance/me` (agent's own history), `GET /attendance/status` (current clocked-in state, drives the UI toggle), `GET /attendance?userId=` (admin, any agent).
- **`modules/performance-targets/`**: `PerformanceTarget` schema is deliberately generic (`metricKey: string`, not an enum) per the product brief's own instruction to avoid a rigid single-metric system — only `"deliveriesCompleted"` has real achievement computation today (a new metric is one new `case` in `PerformanceTargetsService.computeActualValue`, never a schema change). `currentPeriodRange()` auto-computes `periodStart`/`periodEnd` from `daily`/`weekly`/`monthly` (Monday-start weeks) so the admin only picks a period type and a value, never manual dates. Achievement is computed live on every read (`actualValue`, `achievementPercent`), not cached.
- **`OrderRepository.countDeliveredForAgent`** (new, in the existing Orders module): counts `delivered`/`completed` orders for an agent whose `updatedAt` falls in a date range — an approximation of "when delivered" (no dedicated delivered-at timestamp on `Order`; exact-timestamp precision via the `OrderEvent` log was judged unnecessary complexity for a target-tracking feature). `PerformanceTargetsService` injects `OrdersService` to call it — Managing Pro depends on Orders, not the reverse.
- Two new entity codes (`ar`, `pt`) added to the id-generator registry.

### Frontend
- Delivery portal: `ClockInOutCard.tsx` (status badge, one-shot best-effort geolocation capture, Clock In/Clock Out button) and `MyTargetsCard.tsx` (achievement progress bar) — both on the "My Deliveries" landing page, gated behind `features.managingPro`.
- Admin: `DeliveryAgentDetail.tsx` gained a third tab, "Attendance & Targets" (only rendered when the add-on is on), holding `AgentTargetsCard.tsx` (achievement bars + a small inline form to set a new target: metric/period/value) and `AttendanceHistoryCard.tsx` (table of clock-in/out records).
- `managingPro` added to `KNOWN_ADDON_FEATURE_KEYS` — assignable via the utility portal's existing (already-generic, no changes needed) add-on UI.

## Decisions made

- **No late/absent/leave classification, no shifts, no overtime** — P0 is raw clock-in/out punches only, matching the "smallest useful version" pattern established for Delivery Pro. The product brief's fuller attendance vision is explicitly deferred, not abandoned.
- **Only one computed metric (`deliveriesCompleted`)**, but the schema/DTO/service shape is fully generic — the brief was explicit about avoiding a rigid single-metric target system, so the *model* had to be generic even though only one metric actually resolves to a real number today.
- **`updatedAt` as a stand-in for "delivered at"** rather than joining the `OrderEvent` log for an exact timestamp — simpler, and precise-to-the-day accuracy is enough for a weekly/monthly target, not worth the added query complexity.
- **`managingPro` is not bundled with anything** (unlike `deliveryPro`, which now includes `liveTracking`) — attendance/targets have no functional dependency on live location or delivery-assignment features, so there's no reason to force a bundle.

## Verification performed

- Backend: `tsc --noEmit` and `nest build` both clean; all new routes confirmed mapped in the Nest startup log.
- Frontend: `tsc --noEmit` and `eslint` clean on every file touched.
- Live end-to-end via the Claude-in-Chrome browser extension + direct API calls against the same running local instance used for Delivery Pro's own verification:
  - Created a real "Managing Pro" add-on via the utility portal's API and assigned it to the test agency.
  - Clocked an agent in via `POST /attendance/clock-in` with a location, confirmed `GET /attendance/status` flipped to `clockedIn: true`.
  - Set a "5 deliveries/week" target for the agent, confirmed `actualValue: 0` before any delivery existed.
  - Delivered a real order for that agent, re-checked the target — `actualValue: 1`, `achievementPercent: 20` (1/5), confirming the achievement computation reads real order data correctly.
  - Confirmed both UI surfaces render this same data correctly: the admin's "Attendance & Targets" tab (target progress bar + set-target form + attendance history table with the agent's name populated) and the delivery portal's own Attendance/My Targets cards (with a real clock-out captured, including a real browser-geolocation coordinate, and `workingMinutes` correctly computed as 7 for a ~7-minute session).
  - Confirmed the `managingPro` feature gate actually hides the tab/cards when off (implicitly, by them only appearing after the add-on was assigned) — not separately tested with the add-on removed again, but the same `hasFeature()`/`agencyConfig.features.managingPro` pattern already proven correct for `deliveryPro`.

## Remaining work

Per the product brief's fuller Managing Pro vision (not built, explicitly deferred as P1+):
- Late/absent/leave classification, shift support, overtime.
- Incentive engine (rule-based bonus calculation on top of target achievement) — brief is explicit this should stay configurable, no hardcoded payroll logic.
- Warehouse-manager role with granular permissions (a separate, still-open item from `todo.md` predating this module).
- More metric keys beyond `deliveriesCompleted` (e.g. collection amount, attendance rate) — each is a small, isolated addition once there's a real need.
