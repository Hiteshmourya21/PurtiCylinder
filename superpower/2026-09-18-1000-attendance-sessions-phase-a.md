# Managing Pro — attendance redesign, Phase A (2026-09-18)

User gave a very large (55-section) expansion spec covering Delivery Pro, Managing Pro, and Intelligence Pro, explicitly forbidding Communication Pro/Engagement Pro and any new paid dependency, and asked for a concise implementation assessment before coding, then incremental implementation in the four phases they defined (A: attendance foundation, B: delivery inventory, C: delivery operations, D: intelligence). This entry covers **Phase A only** — built, verified, and reported back before starting Phase B, matching how every other module in this project has shipped.

## What changed

**Multi-session attendance.** `AttendanceRecord` redesigned from one clock-in/out pair per document to one document per (agency, user, calendar day) holding a `sessions[]` array — a manual clock-out followed by a later clock-in no longer destroys the earlier session's history. No migration script (small-scale, pre-launch test data) — the repository synthesizes a one-session `sessions` array from pre-2026-09-18 documents at read time, the same fallback-at-read pattern `AddOnRepository` already uses for `AddOn.feature` → `features[]`.

**Automatic first-open attendance.** `AttendanceService.autoClockIn` — idempotent, called once per app open (`DeliveryShell`'s mount effect). Only ever starts the day's first session; if today already has a closed session (a manual clock-out happened), it's a no-op — resuming requires an explicit `manualClockIn`. `ClockInOutCard.tsx` never shows a "Clock In" button for the first session; the backend's `getStatus` now returns `canManuallyClockIn` so the frontend knows exactly when the button should appear.

**App-active time ≠ attendance duration.** New `AgentActivityEvent` collection (`app_foreground`/`app_background`/`navigation_started`/`navigation_returned`) — evidence, not proof of work. RN shell gained a small `AppState.addEventListener('change', ...)` in `WebViewShell.tsx` that relays foreground/background transitions over the existing bridge (no new native subsystem, no background GPS). Web side batches these in a module-level singleton (`activityEventBatcher.ts`, mirrors `captureNativeMessagesGlobally`'s existing style) and flushes every 30s / on unload; `NavigateButton` gained an optional `onNavigate` callback, wired in the three delivery-portal call sites, that logs `navigation_started` immediately and the batcher auto-pairs the next `app_foreground` as `navigation_returned` for that order.

**Deterministic, evidence-only inactivity reasons.** `activity-calculations.ts` — two pure functions (`computeAppActiveMinutes`, `computeInactivityGaps`), unit-tested (9 tests, no DB). A gap only gets `reason: 'navigation'` when an actual `navigation_started`/`navigation_returned` pair overlaps it; otherwise `reason: null` and the frontend shows "No reason available" — never a guessed reason, per the brief's explicit instruction.

**Admin views.** `ActivityTimeline.tsx` (today's sessions + events + gaps merged chronologically), `AttendanceCalendar.tsx` (GitHub-style month heatmap, status-colored with a legend, click a day for its detail), `AttendanceCorrectionDialog.tsx` (edit a day's sessions/status, reason required, every change lands in the record's `corrections[]` audit array — never a silent overwrite).

**Shifts can be disabled.** `Shift.isActive` — disabling blocks new assignments (`assignShift` checks it) without touching historical attendance or agents already on that shift; the Settings shift list still shows a currently-assigned inactive shift in an agent's own dropdown (with a "disabled" label) so an existing assignment stays visible.

## Architecture notes

- Schema → repository interface → Mongoose repository → DI token → service → controller followed throughout, per the brief's explicit reiteration of the existing convention.
- `IntelligenceReportService`'s management summary and agent-report attendance section both needed fixing for the new shape: they previously counted every `AttendanceRecord` as a "present day" (true under the old one-record-per-punch model) — now records can be `absent`/`leave` with zero sessions, so both now filter to `status === 'present' || status === 'late'`, and read `totalWorkingMinutes` instead of the removed `workingMinutes`.
- `AttendanceService.getStatus` extended with `canManuallyClockIn`/`sessionCount`/`totalWorkingMinutes` rather than adding a second endpoint — the delivery portal's status poll already existed, extending its response was less surface than a new one.
- Deliberately bypassed the shared `useApiMutation` wrapper (always toasts on error) for `autoClockIn` and `logActivityEvents` — both are silent-by-design background actions; a network blip during a 30-second activity-event flush, or an app-open auto-clock-in attempt, should never interrupt an agent with a toast. Both call `deliveryRequest`/`request` directly with a swallowed catch instead.

## Verification

- Backend: `tsc --noEmit`, `nest build`, `eslint --fix` all clean. New Jest coverage: 9 tests for the pure activity-calculation functions, 5 tests for the attendance session state machine (auto-clock-in creates/no-ops/never-reopens, manual clock-in resumes/rejects-when-already-open) — full suite now 19 tests, all passing.
- Frontend: `tsc --noEmit`, `eslint --fix` clean (one pre-existing unrelated warning in `AgentPerformance.tsx`, not touched this session; confirmed via `git status` that the 4 lint errors `eslint --fix` surfaced in `CompleteDeliveryDialog.tsx`/`DeliveryAccountForm.tsx` are pre-existing and in files this session never modified).
- **Live boot against the real dev DB** again (DNS-over-HTTPS workaround, alternate port) — clean "Nest application successfully started," every new route mapped (`auto-clock-in`, `activity-events`, `agents/:userId/timeline`, `agents/:userId/calendar`, `:id/correct`, `shifts/:id` PATCH), no schema/DI errors. Applied the two lessons from previous sessions' boot-caught bugs (explicit `type:` on every nullable `@Prop()`, verified every new cross-module `exports` array before writing the importing module) — no repeat of either bug class.
- **Not verified**: no live endpoint call with a real agency/token, no on-device walkthrough. The RN `AppState` bridge addition specifically needs a real device/emulator test — nothing in this sandbox can exercise `WebViewShell.tsx`'s native code path.

## Known gaps / deliberate scope cuts (Phase A)

- `listForAgency`'s date-range filter won't match legacy (pre-redesign) documents, since those never got a `date` field written — `findForDate`/`listForUser`/`listForCalendar` all have an explicit legacy fallback, `listForAgency` doesn't. Affects only historical test data from before 2026-09-18, not new writes.
- The calendar heatmap's color is status-only (never duration-weighted) per the brief's explicit "ensure status remains distinguishable from duration" instruction — a present day with 2 hours and one with 10 hours render identically; the click-through detail panel shows the actual duration.
- `markAbsentees`/correction loops are still per-agent linear queries, not bulk aggregates — fine at small-agency scale, unchanged from the existing Managing Pro pattern.

## Next

Phase B (delivery inventory: agent-truck/customer manual adjustment with a new audit collection, warehouse-adjustment-optional checkbox) is next per the user's own explicit phase ordering — not started this session.
