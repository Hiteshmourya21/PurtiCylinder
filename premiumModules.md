> **Archived (2026-12-13).** Historical reference only: current plan is `ROADMAP.md`, current state `todo.md`. Kept at this path because code comments cite it.

# Premium Modules — Product & Architecture Plan

_Written 2026-09-15. This is the living reference for the five premium modules (Delivery Pro, Communication Pro, Intelligence Pro, Managing Pro, Engagement Pro) described in the user's product brief. Update it as modules are built — check off feature-matrix rows, record architecture decisions, don't let it go stale like `frontend.md` did on the utility portal._

Core ERP (items 1–5 in `todo.md`) is done. This doc is the Step 1–6 output (Understand → Inventory → Dependency Map → Product Design → Prioritize → Architecture) for item 6 ("new sellable add-ons/features") per `CLAUDE.md` §30. **Engagement Pro is deliberately deprioritized throughout, per explicit user instruction.**

---

## 1. Current State — what already exists per module

### Delivery Pro
- **Order lifecycle** fully modeled: `backend/src/modules/orders/schemas/order.schema.ts`, status enum `pending→assigned→pickedup→in-transit→(delivered|partial-delivery)→delivered→completed/cancelled`, append-only `OrderEvent` log (`orders.service.ts` `logEvent()`).
- **Assignment**: 100% manual (`OrdersService.assignDeliveryAgent()`, `orders.service.ts:235`). No nearest-agent logic. `OrdersService.getNearbyOrders()` (`orders.service.ts:828`) already has a `haversineKm()` helper (line 955) — agent-facing pull, not admin-facing push — reusable for smart-assignment scoring.
- **Live location**: `User.currentLocation {lat,lng,updatedAt}`, single-point overwrite (no history — Atlas M0 storage constraint). Write path `PATCH /delivery/location` already gated on the `liveTracking` add-on via `AgenciesService.hasFeature()`. Read paths: `GET /delivery/active-agents`, `GET /orders/:id/tracking`. **Pull-only (REST, 60s poll on frontend), no socket-pushed location stream.**
- **OTP + partial delivery**: fully built (`deliver()`, `orders.service.ts:355`), truck inventory is a shared pool per agent, not per-order.
- **Agent stats that already exist**: cash-in-hand, cylinder-stats, activity log (`orders.service.ts:726/736/776`) — all transaction-derived, not a dedicated performance module.
- **Frontend**: admin live map (`src/module/deliveryTracking/`, react-leaflet, client-side O(agents×orders) join — known limitation), `AssignAgentDialog.tsx` (manual picker, no distance/workload shown yet), delivery portal order queue/detail/OTP/partial-delivery screens, `DeliveryNearbyOrders.tsx` (haversine-sorted, informational only), `LocationSharingToggle.tsx` + `useShareLocation.ts` (explicit opt-in toggle).
- **SLA/priority/delivery slots — built** (stale as of an earlier snapshot of this doc): `Order.priority`/`expectedDeliveryBy`/`promisedDeliveryBy` (2026-09-16, delivery-sla module) and `Order.requestedSlot`/`slotConfirmedAt` (2026-09-22, `OrdersService.confirmSlot` — see `superpower/2026-09-22-2034-delivery-pro-delivery-slots-increment-3.md`) both shipped. Delivery slots deliberately reuses `expectedDeliveryBy` as the confirmed deadline rather than adding a second field.
- **Gaps**: `DELIVERY_DELAYED` notification type exists in the enum but is dead code — nothing ever emits it; no route optimization; no background/native GPS (RN shell has zero location module — tracking only works while the WebView tab is foregrounded); delivery-agent authorization gap (an agent can view any order in their agency, not just assigned ones).

### Communication Pro
- **Single choke point confirmed**: `NotificationsService.create()` (`backend/src/modules/notifications/notifications.service.ts:27`) — persist → trim → socket emit → push send, never throws, every notification call site already funnels through it or `createMany()`.
- **Push**: `backend/src/common/push/` — `PushProvider` interface, `FcmPushProvider` vs `NoopPushProvider`, already wired into the choke point (every notification type gets push for free). RN shell relays FCM token over the bridge; backend never calls the device directly. **Real FCM send unverified end-to-end** — implemented/typechecked only, no live device test performed by any prior session.
- **Realtime sockets**: `backend/src/modules/realtime/realtime.gateway.ts`, per-user rooms only (`user:<id>`), thin-event payload, frontend `useRealtimeInvalidation` wired into all three portal auth wrappers.
- **Mail**: `backend/src/common/mail/` — swappable `MailProvider` (Brevo vs console), but only ONE template exists (onboarding email) and mail is **not** integrated into the `NotificationsService.create()` choke point — it's a separate call path used only at account-creation time.
- **Gaps**: no channel-selection layer at all (every notification always goes in-app+socket+push simultaneously — no way to say "this one should also go by WhatsApp/email"); no communication-preference model on `User`; **no WhatsApp integration or abstraction whatsoever** (confirmed zero hits); no in-app UI for preference toggles.

### Intelligence Pro
- **`AnalyticsService`** (`backend/src/modules/analytics/analytics.service.ts`): `getDashboard()` (KPIs, ordersByStatus, ordersOverTime, cylinderDemand, paymentVsUdhar, topCustomers, agentPerformance), `getPeriodComparison()` (current vs. prior period % deltas), `getUsage()` (plan-limit usage). Admin-only, agency-scoped, one big aggregation per call (`AnalyticsRepository`).
- **Frontend**: `recharts` already installed, `DashboardCharts.tsx`, and an undocumented `AdvancedAnalytics.tsx` + `GrowthCard.tsx` already building period-over-period growth cards — this is already partially "Intelligence Pro Level 1" territory.
- **CSV export pattern** established and must be followed: `backend/src/common/utils/csv.util.ts` `toCsv()`, in-memory only, no `fs` writes (Atlas free-tier storage constraint — same rule as invoices/receipts).
- **Undocumented `actionCenter` frontend module** (`src/module/actionCenter/`, `ActionCenter.tsx`, `RestockDialog.tsx`) — appears to be a low-stock/order-queue operational surface already. Natural home to extend into the cross-module "Action Center" described in the product brief §8/§29 — **no backend model backs it yet**, worth checking what it currently reads before assuming it needs a new endpoint.
- **Gaps** (as of the 2026-09-15 assessment; MVP shipped 2026-09-16, see below): no cohort/segmentation analysis, no forecasting/prediction (stock-out, churn, demand), no cross-agency/platform-wide analytics for the utility portal, no persisted "insight" — everything today is computed live per request, nothing is generated-and-stored for an Action Center to consume/dismiss.
- **Update 2026-09-16**: the persisted-insight gap is now closed — `InsightAction` model + a deterministic insight-rules engine + a report generator (business/customer/agent, CSV/PDF export) shipped as the Intelligence Pro MVP, gated behind a new `intelligencePro` add-on. See `superpower/2026-09-16-1000-intelligence-pro-mvp.md` and the updated feature matrix below. Forecasting/prediction and cross-agency analytics remain out of scope (P1/P2, not built).

### Managing Pro
- **Confirmed fully greenfield.** Zero hits for attendance/clock-in/incentive/target/employee across backend and frontend. `Role` enum is still just `platform_admin | admin | delivery_agent | consumer` — no warehouse-manager role (already flagged as an open gap in `todo.md` item 6).
- Existing adjacent pieces: warehouse movement audit trail (`MovementsTable.tsx`), agent cash-in-hand/cylinder-stats/activity endpoints (reusable as performance-metric inputs).

### Engagement Pro _(lower priority — sketched only)_
- Customer 360 partially exists: `CustomerDetail.tsx`, `LedgerStatementCard.tsx`, `UdharActions.tsx`, order/pickup history. `topCustomers` aggregation is the closest thing to segmentation.
- **Confirmed fully greenfield beyond that**: no segments, no campaigns, no loyalty/referral, no CRM notes.

### Cross-cutting foundation (all modules)
- **Multi-tenancy**: `assertSameAgency()` (`backend/src/common/utils/tenant.util.ts`) — every new tenant-scoped service method must call it before returning/mutating a fetched document.
- **Repository/Unit-of-Work pattern** (backend.md §16–17): every new schema needs an entity code in `common/identifiers/id-format.util.ts`, a repository interface + Mongoose impl + DI token, a service that injects the repository token (never `@InjectModel` directly), optional `ctx?: TransactionContext` for transaction joining.
- **Feature gating**: `AgenciesService.hasFeature(agencyId, key)` is the reusable backend gate (same pattern `liveTracking` uses on `DeliveryController.updateLocation`). `AddOn` schema currently has **one feature key per add-on** (`feature: string`) — see §6 for why this needs to become `features: string[]` before bundling a "module" of several capabilities under one purchase.
- **No job scheduler exists at all** — confirmed zero `@nestjs/schedule`/Bull/agenda anywhere. Every "periodic"-looking thing today runs inline at write time. This blocks SLA detection, scheduled reports, inactivity/refill detection, attendance auto-marking — needed starting Delivery Pro Phase 1.
- **Utility portal add-on assignment UI already generic** (`AddOnsAssignmentCard.tsx`, `useAssignAddOnApi`) — adding a new add-on row is close to a one-line change to `KNOWN_ADDON_FEATURE_KEYS` today; will need a small extension once add-ons carry multiple feature keys.

---

## 2. Missing Foundational Infrastructure (build once, all modules depend on it)

| # | Gap | Needed by | Fix |
|---|---|---|---|
| 1 | ~~No background job scheduler~~ — **DONE 2026-09-16**, `@nestjs/schedule@4.1.2` (pinned for NestJS 10 compat) installed, `ScheduleModule.forRoot()` in `app.module.ts`. Three `@Cron` jobs live: `DeliverySlaService.sweepAllAgencies` (every 10 min, SLA delay detection), `AttendanceScheduler.markYesterdaysAbsentees` (daily 1am), `IntelligenceScheduler.generateDailyInsights` (daily 6am). No Redis/Bull — single-instance cron, each job sweeps every active agency itself and skips agencies without the relevant add-on. | Delivery Pro (SLA), Communication Pro (scheduled reports), Intelligence Pro (nightly aggregation), Managing Pro (auto-absent marking), Engagement Pro (inactivity detection, campaign sends) | Communication Pro's scheduled email reports and a DB-backed retry queue (e.g. WhatsApp sends) still need building when that module starts — the scheduler itself is no longer the blocker. |
| 2 | `AddOn.feature` is a single key, not a bundle | Every module (each bundles 2–6 capabilities under one commercial purchase) | Migrate `AddOn.feature: string` → `AddOn.features: string[]` (backward-compatible: wrap existing values in an array on migration). Utility portal `AddOnFormDialog`/`AddOnsAssignmentCard` need a multi-select instead of single-select. |
| 3 | No notification channel-selection layer | Communication Pro (core requirement — "Order Delivered → Push + WhatsApp") | New `CommunicationRule` collection (agency-configurable event→channels mapping, sensible seeded defaults) sitting *inside* the `NotificationsService.create()` choke point, not a parallel path. |
| 4 | No WhatsApp abstraction | Communication Pro (P0), later Engagement Pro campaigns | `WhatsAppService → WhatsAppProvider` interface, mirroring `MailProvider`/`PushProvider`. First real implementation via Meta Cloud API or a BSP (see `manualSetup.md`). |
| 5 | No SLA/priority/delay concept on `Order` | Delivery Pro (P0) | Add `priority`, `promisedDeliveryBy` (computed at assignment from agency-configurable default SLA minutes), a cron that flags breaches. |
| 6 | No persisted "insight/action" model | Intelligence Pro, cross-module automation (brief §20) | New `InsightAction` collection — the single place Delivery Pro delay alerts, Intelligence Pro churn/stock predictions, and Managing Pro underperformance flags all surface as dismissible/actionable cards, backing the existing (currently ad-hoc) `actionCenter` frontend module. |
| 7 | No communication-preference data on `User` | Communication Pro | `User.whatsappOptIn: boolean` (default true — Meta's utility-template messages sent in response to a user-initiated action like placing an order don't require separate opt-in the way marketing does; note the compliance nuance in `manualSetup.md`). Push already exists via `deviceTokens`. |
| 8 | ~~Delivery-agent can view any order in their agency, not just assigned ones~~ — **FIXED 2026-09-21**. `OrdersService.getDetailForUser` now checks `Role.DELIVERY_AGENT` ownership the same way it already did for `Role.CONSUMER`; a related bug in `listForUser` (an agent passing `?deliveryAgent=unassigned` bypassed the own-orders restriction entirely, returning every order in the agency) was fixed the same session. See `superpower/2026-09-21-1500-security-hardening-and-area-performance.md`. | Delivery Pro (agent-facing performance/analytics) | Closed. |
| 9 | No native/background GPS in the RN shell | Delivery Pro, if true background tracking becomes a requirement | Not needed for Phase 1 (current foreground-only web-geolocation tracking is enough for a recommendation-based assignment UI); flag as a later native module addition (`react-native-background-geolocation` or similar) only if the business case justifies it — don't build speculatively. |

---

## 3. Feature Matrix

Legend — **Existing** / **Partial** / **Missing**. Priority: P0 = first paid version, P1 = high-value follow-up, P2 = advanced, P3 = future/experimental.

### Delivery Pro

**MVP shipped 2026-09-15**, **P1 ops slice shipped 2026-09-16** (see `superpower/2026-09-16-1100-p1-expansion.md`), **delivery operations expanded 2026-09-19** (see `superpower/2026-09-19-1200-delivery-operations-phase-c.md`): customer coordinates (map picker, no paid geocoding), assisted agent assignment (ranked suggestions — now also attendance/stock-aware — admin decides), nearest-drop (agent's own active orders sorted by proximity), a Google Maps Navigate button everywhere a destination is shown, an ops dashboard, SLA/delay detection (10-minute cron, now disable-able agency-wide), per-order priority (`null`/"no priority" now distinct from "normal"), order reassignment with a required reason + history, and a Delivery Exception Center. Gated behind the existing `deliveryPro` add-on — no new feature key needed for the extension.

| Feature | State | Priority | Depends on |
|---|---|---|---|
| Customer coordinates (map picker + GPS, admin or self-service) | **Existing** | — | `LocationPickerMap` (Leaflet/OSM, no paid API) |
| Assisted assignment (ranked suggestions: distance + workload, admin decides) | **Existing** | — | `AgentSuggestionService`, reuses `haversineKm` |
| Nearest-drop (agent's own active orders, proximity-sorted) | **Existing** | — | `GET /delivery/active-by-proximity` |
| Google Maps Navigate button (free URL scheme, no Directions API) | **Existing** | — | `NavigateButton` |
| Mandatory location sharing while Delivery Pro is active | **Existing** | — | `useDeliveryLocationSharing(mandatory)` |
| Delivery ops dashboard (pending/assigned/active/delayed counts, agent workload) | **Existing** | — | `DeliverySlaService.getOpsSummary`, `DeliveryOpsDashboard.tsx` |
| Delayed-delivery detection + alert | **Existing** | — | `DeliverySlaService.sweepAllAgencies` (10-min cron), writes `InsightAction` + `DELIVERY_DELAYED` notification |
| Delivery status timeline (per-order) | **Existing** | — | already built pre-2026-09-16 on `OrderDetail.tsx` (`GET /orders/:id/activity`), now also shows `reassigned` events |
| Priority deliveries | **Existing** | — | `Order.priority` (`null`/"no priority" distinct from "normal"), `Order.expectedDeliveryBy` (admin override), agency-configurable `defaultSlaMinutes` (with an `enabled` toggle) in Settings, selector in `AssignAgentDialog` |
| Order reassignment (reason required, full history) | **Existing** (2026-09-19) | — | `OrdersService.assignDeliveryAgent` (reassignment branch), `OrderEventType.REASSIGNED`, `AssignAgentDialog` doubles as the reassign UI |
| Delivery Exception Center (unassigned/delayed/approaching-SLA/recent-failures, unavailable/overloaded agents) | **Existing** (2026-09-19) | — | `DeliverySlaService.getExceptions`, `DeliveryExceptionCenter.tsx` |
| Agent-facing performance view (deliveries/day, avg time, failed/partial rate) | **Existing** (2026-09-19) | — | `DeliverySlaService.getAgentPerformance`, KPI row in `AgentPerformance.tsx` |
| Manual inventory adjustment (agent truck / customer, optional warehouse offset, audited) | **Existing** (2026-09-18) | — | new `InventoryAdjustment` collection, `InventoryAdjustmentsService.adjust`, `InventoryAdjustmentDialog.tsx` — see `superpower/2026-09-18-1100-inventory-adjustments-phase-b.md` |
| Area-wise delivery performance | **Existing** (2026-09-21) | — | `User.area` (free-text, consumer-only, admin-entered at creation), snapshotted onto `Order.area` at placement time; `DeliverySlaRepository.getAreaPerformance`, `GET /delivery/area-performance`, `AreaPerformance.tsx` in the Delivery Ops dashboard. Deliberately free-text rather than a curated `Area`/`Zone` collection — see the write-up for the trade-off (inconsistent admin typing fragments a real area into separate report rows; reversible later without changing the aggregation). |
| Delivery slots (customer-picked time window) | **Existing** (2026-09-22) | — | `Order.requestedSlot`/`slotConfirmedAt`, `OrdersService.confirmSlot` (`PATCH /orders/:id/confirm-slot`, manager-gated, reuses `expectedDeliveryBy` as the confirmed deadline), `ConfirmSlotDialog.tsx` — see `superpower/2026-09-22-2034-delivery-pro-delivery-slots-increment-3.md` |
| Route optimization / batching | Missing — **explicitly out of scope for now** | P3 | external routing service — evaluate cost/value first, see §7 |
| Background/native GPS tracking | Missing | P3 | new native module, only if business case justifies |

### Communication Pro

| Feature | State | Priority | Depends on |
|---|---|---|---|
| Push notifications (all types) | **Existing** (code-complete, unverified live) | — | verify real FCM send (see `manualSetup.md`) |
| Realtime in-app (sockets) | **Existing** | — | none |
| Notification channel rules (event→channel config) | Missing | **P0** | Infra #3 |
| WhatsApp transactional messaging (order conf., OTP, invoice, payment/udhar reminder) | Missing | **P0** | Infra #4, external WhatsApp account |
| Communication-preference UI (agency-level rule config) | Missing | **P0** | Infra #3 |
| WhatsApp message status tracking (queued/sent/delivered/read/failed) | Missing | **P0** | `WhatsAppMessageLog` model |
| Scheduled email reports | Missing | P1 | Infra #1, existing `MailService` |
| SMS channel | Missing | P3 | new provider, not currently prioritized |

### Intelligence Pro

**MVP shipped 2026-09-16**, **P1 expansion shipped same day** (see `superpower/2026-09-16-1000-intelligence-pro-mvp.md` and `superpower/2026-09-16-1100-p1-expansion.md`), **expanded 2026-09-19** (see `superpower/2026-09-19-1800-intelligence-expansion-phase-d.md` — the final phase of the user's four-phase expansion spec): a generic report generator (business/customer/agent reports, period comparison, CSV+PDF export), a deterministic comparison + insight-rules engine, the `InsightAction` model backing the Action Center, stock-out prediction, daily proactive insight generation, and now full drill-down links, delivery analytics, agent anomaly detection, attendance/performance cross-analysis, customer ordering patterns, inventory-adjustment analytics, Action Center categories, and a real fix to insight deduplication (the dedupe key was period-scoped, so the daily scheduler spawned a duplicate row per day for the same ongoing condition — now agency+type+entity scoped, permanent). Gated behind the existing `intelligencePro` add-on. Composes existing `AnalyticsService`/`LedgerService`/`WarehousesService`/`AttendanceService`/`PerformanceTargetsService` rather than duplicating them.

| Feature | State | Priority | Depends on |
|---|---|---|---|
| Descriptive dashboards (sales/orders/deliveries/payments/stock) | **Existing** | — | none |
| Period-over-period comparison | **Existing** | — | none |
| Customer/agent/business report generator (preview + CSV/PDF export) | **Existing** | — | `IntelligenceReportService`, `report-csv.util.ts`, `printReport.ts` (zero-dep print-popup PDF, no PDF library in the project) |
| Deterministic insight engine (growth/decline, inactivity, target achievement, Udhar change, stock-out risk, delivery delays/reassignment, agent anomalies, attendance/completion cross-analysis) | **Existing** | — | `intelligence/lib/insight-rules.ts` + `stock-prediction.ts` — 10% noise floor, no AI/LLM |
| Action Center (persisted, dismissible recommendations, entity drill-down links, categorized) | **Existing** | — | `IntelligenceScheduler` (daily 6am cron); `category` field (2026-09-19) derived from `type` prefix, filterable via `?category=`; dedupe key fixed 2026-09-19 (was period-scoped, spawned daily duplicates — now `agencyId:type:entityId`, permanent) |
| Stock-out prediction (moving average + reorder threshold) | **Existing** | — | `stock-prediction.ts` — demand-over-period ÷ period-days vs. current stock across warehouses, folded into the business report's own period (range-aware, not hardcoded to 30 days) |
| Business (agency-wide) drill-down (orders/revenue/low-stock/inactive-customers/delivery insights → a filtered list page) | **Existing** (2026-09-19) | — | new `orders_filtered`/`transactions_filtered`/`low_stock`/`customer_list` link types in `insightLinks.ts`; `OrdersTable`/`TransactionsTable` gained `initialFrom`/`initialTo` props |
| Delivery analytics (agency-wide delayed/reassignment rate insights) | **Existing** (2026-09-19), Delivery Pro only | — | `IntelligenceRepository.getAgencyDeliveryPerformanceByAgent`, `deliveryInsightRules()` |
| Agent productivity anomaly flag (cancellation/delay rate vs. agency average) | **Existing** (2026-09-19) | — | `agentAnomalyRules()` — needs ≥3 qualifying agents (≥5 orders each) before computing a baseline |
| Attendance/delivery-performance cross-analysis | **Existing** (2026-09-19) | — | extends `agentInsightRules()`, reuses already-computed comparisons, correlational language only |
| Customer ordering pattern (preferred cylinder type, avg interval, common weekday) | **Existing** (2026-09-19) | — | descriptive only, no new query — `IntelligenceReportService.buildOrderingPattern` |
| Inventory-adjustment analytics (net delta by type, frequently-adjusted targets) | **Existing** (2026-09-19), Delivery Pro only | — | builds on Phase B's `InventoryAdjustment` collection, `IntelligenceRepository.getInventoryAdjustmentAnalytics` |
| Platform-wide (utility portal) cross-agency analytics | Missing | P2 | separate scope, not agency-tenant data |
| Natural-language query / AI layer | Missing | P3 | future LLM integration, explicitly not now |

### Managing Pro

**MVP shipped 2026-09-15**, **P1 expansion shipped 2026-09-16**, **attendance redesigned 2026-09-18**, **warehouse-manager role Increment 1 shipped 2026-09-22** (see `superpower/2026-09-15-0700-managing-pro-mvp.md`, `superpower/2026-09-16-1100-p1-expansion.md`, `superpower/2026-09-18-1000-attendance-sessions-phase-a.md`, `superpower/2026-09-22-0100-warehouse-manager-role-increment-1.md`): multi-session attendance (auto-clock-in on app open, manual clock-out/in, app-active-time + evidence-only inactivity reasons, admin timeline/calendar/correction), shift definitions (now enable/disable-able), a generic performance-target model computing four metric keys, and now a warehouse-scoped `Role.MANAGER` with a 13-item configurable permission set (real backend-enforced gating per action, not just a hidden UI). Gated behind the existing `managingPro` add-on, independent of `deliveryPro`/`liveTracking` — the manager role itself is real-backend-gated behind `managingPro` too (both at creation, and on every permission check thereafter, so removing the add-on immediately cuts off an existing manager's actions, not just future manager creation — caught and fixed mid-build, wasn't gated at first).

| Feature | State | Priority | Depends on |
|---|---|---|---|
| Attendance — multiple sessions/day, auto-clock-in, admin timeline/calendar/correction | **Existing** | — | `AttendanceRecord.sessions[]`, `AgentActivityEvent`, `activity-calculations.ts` |
| Targets (configurable metric, admin sets/views achievement) | **Existing** | — | `PerformanceTarget` — `deliveriesCompleted`, `collectionAmount`, `cylindersDelivered`, `attendanceRate` all computed |
| Late/absent/leave classification | **Existing** | — | `AttendanceRecord.status`; late computed at first clock-in vs. assigned `Shift`, absent via daily cron (`AttendanceScheduler`), leave via admin `markLeave` |
| Working hours / shift support | **Existing** | — | `Shift` model (name/startTime/endTime/graceMinutes/isActive), `Settings → Shifts` tab, per-agent assignment on `AttendanceHistoryCard` |
| App-active time / navigation activity evidence | **Existing** | — | RN `AppState` bridge (`WebViewShell.tsx`), `activityEventBatcher.ts`, deliberately shown separate from attendance duration — not verified on a real device yet |
| Performance metrics (generic, per role) | **Existing** (4 metric keys) | — | `OrderRepository.sumCollectedForAgent`/`sumCylindersDeliveredForAgent`, `AttendanceService.listForAgency` |
| Incentive engine | Missing | P2 | Infra #1, `IncentiveRule` model — configurable only, no payroll integration |
| Warehouse-manager role + granular permissions | **Partial** (Increment 1 shipped 2026-09-22, Increment 2 not started) | — for Increment 1; Increment 2 next | `Role.MANAGER`, warehouse-scoped (`User.warehouse`), 13-permission configurable set (`User.managerPermissions`), `UsersService.assertManagerAllowed` wired into ~13 service methods across Orders/Warehouses/InventoryAdjustments/Users. Logs into the existing `/admin` portal (nav-filtered), not a new portal. Increment 2 (not started): the `requiresApproval` 2-step-verification workflow (currently stored but inert) and the manager audit-trail view. See `superpower/2026-09-22-0100-warehouse-manager-role-increment-1.md`. |
| Admin action audit log | Missing | P1, likely superseded by the manager-permission system's own audit trail (Increment 2) — reassess once that ships rather than building both | separate from performance, general accountability |

### Engagement Pro _(deprioritized — P2/P3 across the board per user instruction)_

| Feature | State | Priority | Depends on |
|---|---|---|---|
| Customer 360 (consolidate existing pieces onto one screen) | Partial (data exists, scattered across tabs) | P2 | none — mostly a frontend aggregation task |
| Dynamic customer segments (high-value/at-risk/inactive/etc.) | Missing | P2 | Intelligence Pro's churn/frequency logic (reuse, don't duplicate) |
| Reactivation/refill-reminder campaigns | Missing | P2 | Communication Pro's WhatsApp channel, Intelligence Pro's expected-refill-date |
| Campaign builder (audience/preview/template/schedule/send/analytics) | Missing | P3 | Infra #1, #4 |
| Loyalty/wallet/referral program | Missing | P3 | not scoped further — revisit after P0–P1 of other modules ship |

---

## 4. Data Model Plan

New/modified Mongoose schemas (all follow the repository pattern — see backend.md §17 — and need entity codes added to `common/identifiers/id-format.util.ts`):

- **`Order`** (modify) — **DONE 2026-09-16**, **revised 2026-09-19**: `priority: 'normal'|'high'|'urgent'|null` (null = no priority set, distinct from normal), `expectedDeliveryBy: Date|null` (admin explicit override, new 2026-09-19), `promisedDeliveryBy: Date|null` (only ever computed when an explicit date was given or SLA is enabled + a priority was set), `delayFlaggedAt: Date|null` (set once by the SLA cron so it doesn't re-notify every run).
- **`AgencyConfig`** (modify, embedded on `Agency`) — **DONE 2026-09-16**, **revised 2026-09-19**: `defaultSlaMinutes: { enabled: boolean } & Record<priority, number>` — `enabled` added 2026-09-19 so SLA deadlines can be turned off agency-wide.
- **`AddOn`** (modify): `feature: string` → `features: string[]` (migration wraps existing value).
- **`CommunicationRule`** (new): `{agencyId, eventType, channels: ('push'|'whatsapp'|'inapp'|'email')[]}` — agency-configurable, seeded with sensible defaults per event.
- **`WhatsAppMessageLog`** (new): `{agencyId, recipientId, relatedOrderId?, templateName, phone, providerMessageId, status: 'queued'|'sent'|'delivered'|'read'|'failed', error?, queuedAt, sentAt?, statusUpdatedAt?}`.
- **`User`** (modify): `whatsappOptIn: boolean` (default true).
- **`InsightAction`** — **DONE 2026-09-16**: `{agencyId, type, severity: 'info'|'warning'|'critical', message, recommendedAction, relatedEntityType?, relatedEntityId?, status: 'open'|'dismissed'|'actioned', dedupeKey, generatedAt, actionedAt?, actionedBy?}` — written by Intelligence Pro's report generator and Delivery Pro's SLA sweep so far; reusable by Managing Pro next.
- **`AttendanceRecord`** (modify) — **DONE 2026-09-16**: `status: 'present'|'late'|'absent'|'leave'` added (was raw punches only).
- **`Shift`** — **DONE 2026-09-16**: `{agencyId, name, startTime, endTime, graceMinutes}`; `User.shift: string|null` is the assignment.
- **`PerformanceTarget`**: `{agencyId, userId, metricKey: string, period: 'daily'|'weekly'|'monthly', targetValue, periodStart, periodEnd}` — `metricKey` is a free string, not an enum. **DONE 2026-09-16**: 4 keys now computed (`deliveriesCompleted`, `collectionAmount`, `cylindersDelivered`, `attendanceRate`).
- **`IncentiveRule`** (new, P2): `{agencyId, name, metricKey, thresholdValue, amountPerUnit?, flatBonus?, isActive}`.
- **`Role`** enum (modify, P1): add `warehouse_manager`; needs a new permission-check convention scoped to warehouse id, not just agency id (no precedent yet — design before building, per `todo.md`'s existing note).
- **`CustomerSegment` / `Campaign`** (new, Engagement Pro — P2/P3, defer schema detail until that phase starts).

---

## 5. Backend Architecture

- **New modules** (each: schema → repository interface + Mongoose impl + DI token → service → controller, per existing convention):
  - `modules/delivery-sla/` — SLA cron + delay detection + `InsightAction` writer.
  - `modules/communication-rules/` — `CommunicationRule` CRUD + the resolver `NotificationsService.create()` calls to decide channels.
  - `modules/whatsapp/` — `WhatsAppService` → `WhatsAppProvider` interface → `MetaCloudApiProvider`/`BspProvider` implementations (mirrors `common/mail/`, `common/push/` exactly). `WhatsAppMessageLog` writes on every send + a webhook endpoint for delivery/read receipt callbacks.
  - `modules/attendance/` — clock-in/out endpoints, `AttendanceRecord` CRUD, daily auto-absent-marking cron.
  - `modules/performance/` — `PerformanceTarget` CRUD + achievement calculation (reads existing agent-stats endpoints, doesn't duplicate their data).
  - `modules/insights/` — `InsightAction` CRUD + the generator jobs (delay detection feeds it from `delivery-sla`; stock-prediction and churn-detection jobs live here directly since they're Intelligence Pro's domain).
- **Modified**: `NotificationsService.create()` gains a channel-resolution step (calls `CommunicationRulesService.resolveChannels(agencyId, eventType)` before deciding whether to also enqueue a WhatsApp send) — this is the one place that changes for every existing notification type, same low-risk pattern as the push rollout.
- **Domain events**: per the brief's explicit instruction (§25), prefer light NestJS `EventEmitter2` (`@nestjs/event-emitter` — not currently installed) over direct service-to-service calls for the new cross-module triggers: `OrderDelayed`, `StockPredictedCritical`, `CustomerInactive`, `AgentClockedIn/Out`. Existing choke points (`NotificationsService.create()`) stay as-is; new cross-module automation (§20 of the brief) should emit/listen via this event bus rather than services calling each other directly. This is a genuinely new piece of infrastructure — introduce it once, in Delivery Pro Phase 1, not per-module.
- **Background jobs** (`@nestjs/schedule`, new dependency): SLA/delay check (~10 min), daily attendance auto-absent marking, daily stock-prediction + churn-detection (Intelligence Pro), WhatsApp send-queue drain (DB-backed, poll `WhatsAppMessageLog` status `queued`, no Bull/Redis).
- **APIs**: additive only — new controllers per module above, all behind `assertSameAgency` + `hasFeature()` gates. No breaking changes to existing endpoints.

## 6. Frontend Architecture

- **Admin portal**: new `src/module/deliveryOps/` (dashboard + assignment recommendation panel, extends `AssignAgentDialog.tsx`), new `src/module/attendance/` + `src/module/performance/` (Managing Pro), new `src/module/communicationSettings/` (channel-rule config UI in Settings), extend existing `src/module/actionCenter/` to read from the new `InsightAction` backend model instead of/alongside its current ad-hoc sources.
- **Delivery portal**: clock-in/out widget in the shell header (next to existing `AvailabilityToggle`/`LocationSharingToggle`), personal performance/target view.
- **Customer portal**: communication-preference toggle (WhatsApp opt-in) in account settings.
- **Utility portal**: `AddOnFormDialog`/`AddOnsAssignmentCard` need a multi-select for `features: string[]` once Infra #2 lands; add the new module feature keys to `addOnFeatureKeys.ts`.
- **Hooks**: every new hook file follows the existing per-portal `useApiQuery`/`useApiMutation` convention — new files under `hooks/api/<domain>/` importing from the correct portal subfolder.
- **Charting**: reuse `recharts` (already installed) — no new charting dependency needed for any of the five modules' Phase 1–2 scope.
- **i18n**: admin/delivery-facing premium UI needs a dedicated i18n pass (unlike `/user`, it doesn't inherit free coverage) — budget this explicitly per module, don't assume it's free.

## 7. Mobile Architecture

- **Push**: already built end-to-end in code; real-device verification is the only remaining step (see `manualSetup.md`).
- **Delivery Pro**: no native change needed for Phase 1 (dashboard/SLA/smart-assignment are all backend+admin-web). If background GPS tracking becomes a real requirement later (P3), that's a new native module + Android foreground-service handling — don't build speculatively.
- **Managing Pro attendance**: clock-in/out is a web-UI action inside the WebView (delivery portal) — no native change needed unless GPS-validated clock-in is required, which can reuse the existing foreground browser-geolocation pattern already used for `liveTracking`.
- **WhatsApp**: entirely backend-to-Meta/BSP, zero mobile-app involvement.

## 8. External Services

**Required** (Communication Pro P0):
- **WhatsApp Business Platform** (Meta Cloud API directly, or a BSP like AiSensy/Interakt/WATI/Gupshup/Twilio/360dialog on top of it) — see `manualSetup.md` for the full account-creation walkthrough. Design the provider abstraction so switching between "direct Meta" and "via BSP" is a config change, not a rewrite (per CLAUDE.md's explicit instruction not to hardcode a provider).

**Already integrated, needs live verification**:
- **Firebase Cloud Messaging** — code done, real-device send never verified.

**Optional, defer until justified**:
- **Maps/routing API** (Google Maps Platform Directions/Distance Matrix, or self-hosted OSRM) — only needed for Delivery Pro P3 route optimization. Current smart-assignment (P0) needs only the haversine distance already computed in-process — no external dependency. Don't introduce a paid routing API before route optimization is actually being built and its cost is weighed against the value (per CLAUDE.md's explicit instruction).
- **Payment gateway** (Razorpay/PayU) — relevant to automated add-on billing, not to any of the five modules' core functionality. Add-on assignment stays manual via the utility portal for now (already works, already generic). Revisit only if/when the user wants self-serve subscription billing.
- **AI/LLM** — explicitly deferred per the brief §32/§33; Intelligence Pro should stay deterministic (moving averages, thresholds, frequency analysis) through P0–P1.

## 9. Monetization Architecture

- Each module = one `AddOn` row (once `features: string[]` migration lands, one add-on can bundle several feature keys) assignable per-agency via the existing (already generic) utility-portal add-on UI. No plan/add-on schema redesign needed beyond the `features` array migration.
- Existing `liveTracking` add-on: keep as-is for agencies already on it; Delivery Pro's new capabilities (SLA alerts, smart assignment, workload dashboard) ship as additional feature keys — bundle them into a new `deliveryPro` add-on that can be assigned alongside or in place of the standalone `liveTracking` one. Don't force a breaking migration on existing `liveTracking` subscribers.
- Usage-based costs (WhatsApp messages, future SMS/AI): track via `WhatsAppMessageLog` counts per agency per period, surface in the existing `GET /analytics/usage` pattern (already keyed to match `Plan.limits`) — actual **charging/invoicing** for usage overage stays manual/outside-the-system for now (no payment gateway exists); this doc's job is to make usage visible, not to build billing automation prematurely.
- `Plan`/`AddOn` `billingPeriod`/`price` fields already exist as metadata — sufficient for now; don't build proration/invoicing until a real commercial need appears.

## 10. Recommended Roadmap

The user's original hypothesis (`CLAUDE.md` §31) was Delivery → Communication → Managing → Engagement → Intelligence. Two adjustments, both consistent with "keep Engagement lower priority":

1. **Intelligence Pro moves ahead of Engagement Pro.** The brief's own cross-module example (§20) has Intelligence Pro *detect* the refill/churn signal that Engagement Pro then *acts on* — Engagement's segments/campaigns are consumers of Intelligence's output, not a parallel track. Building Engagement first would mean building throwaway detection logic inside it. Intelligence Pro's P0 (Action Center backend + basic prediction) can ship as a thin, low-risk layer on top of dashboards that already exist.
2. **Intelligence Pro's P0 slice is deliberately small** — not the full predictive/prescriptive vision (Levels 3–4), just Level 1–2 (descriptive/diagnostic, already 80% built) plus the `InsightAction` persistence model, so it's ready to receive events from Delivery Pro's SLA cron and Managing Pro's attendance job as those ship.

| Phase | Module | Scope | Why here |
|---|---|---|---|
| **0** | Foundation | `@nestjs/schedule`, `InsightAction` model, `AddOn.features[]` migration, `EventEmitter2` for cross-module events | Every later phase depends on at least one of these; build once |
| **1** | Delivery Pro | Ops dashboard, delayed-delivery detection, smart-assignment recommendation panel | Zero new external accounts, reuses the most existing infra, highest immediate ops value, matches user's own hypothesis |
| **2** | Communication Pro | Channel rules, WhatsApp transactional messaging, message status tracking, real FCM verification | Needs external account setup (longest lead time — start the WhatsApp account/verification process early, in parallel with Phase 1 dev) |
| **3** | Managing Pro | Attendance, performance metrics, targets; warehouse-manager role as a P1 follow-up | Builds on Delivery Pro's agent-stats reuse; attendance data also feeds Delivery Pro's "agent unavailable → rebalance" automation (brief §20) |
| **4** | Intelligence Pro (P0–P1 slice) | Action Center backend, stock-out prediction, churn/inactivity detection, agent-productivity trend flags | Consumes events from Phases 1–3; deliberately thin scope, not full BI platform |
| **5** | Engagement Pro _(lowest priority)_ | Customer segments (reuse Intelligence's churn logic), refill reminders, basic campaign send | Explicitly deprioritized per user instruction; revisit scope once Phases 1–4 are live and the user has real usage data to decide what's worth building |

**Start the WhatsApp account/business-verification process (see `manualSetup.md`) as soon as Phase 1 begins** — Meta business verification can take days, and Phase 2 shouldn't be blocked waiting on it.

## 11. First Build Recommendation

**Delivery Operations Dashboard + Delayed-Delivery Detection + Smart-Assignment Recommendation** (Delivery Pro Phase 1, P0 slice of the feature matrix above).

**Why**: zero new external service dependencies (no account to wait on), reuses more existing code than any other module (order/agent/location data, `haversineKm()`, `listAgentsWithLocation`), and is the most directly measurable ("fewer missed deliveries, faster response to delays") per the brief's own value-proposition framing (§3). It's also the natural place to stand up the two pieces of foundation everything else needs — `@nestjs/schedule` and `InsightAction`.

**Smallest commercially useful version**:
1. Agency-configurable default SLA (e.g. "deliver within 4 hours of assignment") — one field in `AgencyConfig`.
2. A 10-minute cron flags any `assigned`/`pickedup`/`in-transit` order past `promisedDeliveryBy`, writes an `InsightAction`, fires the (currently dead) `delivery_delayed` notification type to admins.
3. Admin dashboard card: "3 deliveries are delayed" (brief §29's exact framing) + agent workload list (active-order count per agent, from existing data).
4. `AssignAgentDialog.tsx` gets a recommendation panel: available agents sorted by distance (haversine) + current active-order count, admin still clicks to assign — matches the brief's explicit "recommendation-based, not fully automatic" instruction (§Smart Assignment).
5. Gate the whole slice behind a new `deliveryPro` add-on (bundles `deliveryPro.dashboard`, `deliveryPro.slaAlerts`, `deliveryPro.smartAssignment` feature keys once `AddOn.features[]` lands).

No new schema beyond `Order.priority`/`promisedDeliveryBy`/`delayFlaggedAt`, `AgencyConfig.defaultSlaMinutes`, and `InsightAction`. No new external account required to ship this slice — WhatsApp account setup can proceed in parallel for Phase 2.

---

## Manual setup

External account/credential steps needed anywhere in this roadmap are tracked separately in **`manualSetup.md`** so they can be followed and checked off outside of a coding session.
