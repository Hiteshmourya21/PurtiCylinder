# Feature & Add-on Gating — What Hides/Restricts What

Living reference for every Plan feature and Add-on this app actually enforces in the UI. Update this file whenever a new gated feature/add-on is added, or an enforcement point moves — it's the single place to check "what does toggling X actually do?" before assuming a plan/add-on change has any effect.

Feature/add-on keys are defined once and reused everywhere:
- Plan limits: `backend/src/modules/plans/plans.service.ts` (`DEFAULT_PLAN_SEED`), curated list in `frontend/src/module/platform/plans/constant/planKeys.ts` (`KNOWN_LIMIT_KEYS`).
- Plan features: same two files (`KNOWN_FEATURE_KEYS`).
- Add-on-unlocked features: `frontend/src/module/platform/add-ons/constant/addOnFeatureKeys.ts` (`KNOWN_ADDON_FEATURE_KEYS`).

All gating reads the resolved `features`/`limits` from `GET /agency/configuration` (admin/user/delivery portals each have their own bound hook: `useAgencyConfigurationApi`, `useUserAgencyConfigurationApi`, `useDeliveryAgencyConfigurationApi`). This resolution already folds in per-agency plan overrides AND any active add-ons (see `AgenciesService.resolveFeaturesWithAddOns`) — nothing downstream needs to know whether a feature came from the base plan, an override, or an add-on.

**Convention**: gating is frontend-only (hide the affordance) except where explicitly noted as backend-enforced too. A client-side hide is UX, not security — anyone hitting the raw API can still call a "hidden" endpoint; add a real backend check before treating any of these as an access-control boundary.

## Plan limits (all backend-enforced since 2026-12-20)

`-1` or a missing value means unlimited. An agency above a limit keeps what it has and can't add more.

| Limit | Checked in | Error code |
|---|---|---|
| `maxWarehouses` | `WarehousesService.create` | `WAREHOUSE_LIMIT_REACHED` |
| `maxDeliveryAgents` | `UsersService.createTenantUser` | `DELIVERY_AGENT_LIMIT_REACHED` |
| `maxConsumers` | `UsersService.createTenantUser` | `CUSTOMER_LIMIT_REACHED` |
| `maxOrdersPerMonth` | `OrdersService.placeOrder` (calendar month) | `ORDER_LIMIT_REACHED` |
| `maxManagersPerWarehouse` | `UsersService` (manager assignment) | see there |

Use `AgenciesService.assertWithinLimit()` for a new limit.

## Plan features

### `multiWarehouse`
- **What it should do**: agency can only ever have the one warehouse it started with; no way to add more.
- **Enforced**: `frontend/src/module/warehouses/component/WarehousesGrid.tsx` — the "Add Warehouse" button/dialog is hidden once the agency already has a warehouse and `multiWarehouse` is off; shows an upgrade message instead. (Pre-existing since Phase 4b — already correct, not touched in this pass.)
- **Also backend-enforced**: `WarehousesService.create()` (`backend/src/modules/warehouses/warehouses.service.ts:37-58`) throws `MULTI_WAREHOUSE_NOT_ON_PLAN` once the agency already has one warehouse and the feature is off, and separately `WAREHOUSE_LIMIT_REACHED` against `limits.maxWarehouses` — a real server-side check, not just a hidden button. (This section previously said "not enforced" — that was stale; fixed in a later session without the doc being updated. Corrected 2026-09-21.)

### `analyticsExport`
- **What it should do**: hide every CSV export button.
- **Enforced** (frontend): `CustomersTable.tsx`, `OrdersTable.tsx`, `module/warehouses/component/MovementsTable.tsx`, `module/transactions/component/TransactionsTable.tsx` — each `ExportCsvButton` is conditionally rendered behind `features.analyticsExport`.
- **Also backend-enforced** (2026-09-21, was frontend-only before): all five export routes now call `AgenciesService.hasFeature(agencyId, 'analyticsExport')` before building the CSV, throwing `ANALYTICS_EXPORT_NOT_ON_PLAN` if off — `GET /users/export`, `GET /orders/export`, `GET /orders/payments/export`, `GET /warehouses/movements/export`, `GET /ledger/transactions/export`. Each is a controller-level check via a directly-injected `AgenciesService` (small private `assertAnalyticsExportEnabled()` helper duplicated per controller, same shape each time) — mirrors `DeliveryController.updateLocation`'s existing pattern, used there rather than a service-level check because this is a cross-cutting plan concern spanning four unrelated modules' own domain services, not something any one of them owns.

### `whiteLabel`
- **What it should do**: hide the branding/theme customization UI.
- **Enforced**: `module/settings/component/SettingsPage.tsx` — the "Branding" tab (and its content, `BrandingSettings.tsx`) only renders when `features.whiteLabel` is on.
- **Also backend-enforced**: `AgenciesService.updateTheme()` already throws `WHITE_LABEL_NOT_ON_PLAN` if the feature is off, regardless of what the frontend shows — this one has a real server-side check, not just a hidden button.

### `udharManagement`
- **What it should do**: hide everything related to udhar/credit tracking.
- **Enforced** (frontend), by surface:
  - Today and Reports: "Udhar Outstanding" KPI (`module/today/component/TodayPage.tsx`, `module/reports/component/ReportsOverview.tsx`).
  - Admin nav: "Transactions" (`/admin/transactions`) is **no longer gated by `udharManagement`** — it was repurposed from a udhar-only ledger view into a general payments feed (`GET /orders/payments`, sourced from `Order.paymentHistory` across every method: cash/UPI/card/credit) so agencies without credit management still see their actual cash/UPI/card collections. It defaults to payments on admin-verified/completed orders, with a filter to also see agent-collected-but-not-yet-admin-verified ones. Credit-method rows simply never occur for a `udharManagement`-off agency, since `CompleteDeliveryDialog` already hides that payment option.
  - Closing an order: with it on, whatever is still owed moves to the customer's udhar. With it off, it stays unpaid on the order (`OrdersService.settleDue`).
  - Customer detail (`CustomerDetail.tsx`): "Udhar Balance" KPI, `LedgerStatementCard`, `UdharLimitForm` all hidden.
  - Customers list (`CustomersTable.tsx`): "Udhar Balance" column hidden.
  - Settings (`AgencyConfigForm.tsx`): "Default udhar limit for new customers" field hidden.
  - Order detail (`OrderDetail.tsx`): the "over udhar limit, can't complete" warning is suppressed (the backend's actual completion-block check is untouched — see below).
  - Delivery portal (`DeliverySteps.tsx`): "Credit (Udhar)" payment-method option hidden; the method defaults to `cash` instead of `credit` once the agency's config resolves.
  - User portal: "Udhar Balance" KPI (`UserDashboard.tsx`) hidden; "Udhar & Payments" nav item hidden (`module/shell/constant/userNavigation.ts`); the `/user/udhar` page (`UdharStatement.tsx`) shows a locked-feature notice if reached directly.
- **Also backend-enforced** (V2-22): `AgenciesService.assertUdharAllowed()` throws `UDHAR_NOT_ON_PLAN` when an agent records a delivery with `method: "credit"` (or with no method, which means credit) in `OrdersService.deliver`, and on `POST /ledger/customers/:id/udhar`. A plan without the key counts as on, as in the app.
- **Left open on purpose**: repayments (`POST /ledger/customers/:id/repayment`), statements and the udhar-limit check still work when the feature is off, so customers can clear what they already owe.
- **Payment-method breakdown chart** (`PaymentBreakdownChart` on the dashboard) is deliberately **not** gated — it reports on payment methods actually used historically, which is a different concern from whether the agency currently has udhar management turned on.

### `pushNotifications` (renamed from `smsNotifications`)
- **What it does**: decides whether a notification also goes to the phone (FCM push). The bell inside the app and live updates work on every plan.
- **Backend-enforced** (V2-23): `NotificationsService.push()` skips sending when the resolved feature is `false`. A plan without the key counts as on. There is nothing to hide in the frontend.
- **The seeded Free plan has it off.** Tick "Push Notifications" on every plan that should have it.
- An old `smsNotifications` key is ignored.
- **Related, NOT plan features**:
  - Onboarding email — planned via Brevo, not a feature flag.
  - WhatsApp transactional messaging — planned as a future **add-on** (see below), not a plan feature.

## Authorization fixes (not feature gates, but worth cross-referencing)

- **Delivery-agent order visibility** (2026-09-21): `OrdersService.getDetailForUser`/`getActivity`/`getTracking` previously only checked ownership for `Role.CONSUMER` — a delivery agent could view any order's detail/activity/tracking in their own agency, not just orders assigned to them. Fixed with a matching `Role.DELIVERY_AGENT` ownership check. `listForUser` had a related bug: an agent passing `?deliveryAgent=unassigned` bypassed the own-orders restriction entirely (the fallback branches that would otherwise apply were both admin-only), returning every order in the agency. Both fixed in `orders.service.ts`; see `superpower/` for the write-up and `orders.service.visibility.spec.ts` for the regression tests. Not a plan/add-on gate — this was a straight authorization bug, present for every agency regardless of plan.

## Add-ons

### `liveTracking` (feature key unlocked: `liveTracking`)
- **What it should do**: hide the admin's live-tracking map and stop delivery agents from being able to share their location, when the agency doesn't have this add-on.
- **Enforced, frontend**:
  - Admin: the "Live map" tab of Dispatch (`module/dispatch/component/DispatchPage.tsx`) is hidden. `/admin/tracking` redirects to it.
  - Order detail map (admin and customer): `DeliveryMapCard` shows the agent's name and Call on every plan, and the map only with `liveTracking`.
  - Delivery portal: the location-sharing toggle (`module/shell/component/LocationSharingToggle.tsx`, driven from `DeliveryShell.tsx`) is hidden entirely when the add-on is off, and `useDeliveryLocationSharing` refuses to turn sharing on (and ignores a stale "was on" from localStorage) when not allowed — so it can't get stuck retrying into the backend's rejection below.
- **Enforced, backend** (this one has a real server-side check, not just a hidden button): `DeliveryController.updateLocation` (`PATCH /delivery/location`) calls `AgenciesService.hasFeature(agencyId, 'liveTracking')` first and throws `LIVE_TRACKING_NOT_ON_PLAN` if it's off — mirrors the existing `WHITE_LABEL_NOT_ON_PLAN` pattern on `updateTheme`. Since this blocks the only place `User.currentLocation` ever gets written, every *read* path (the admin map's `GET /delivery/active-agents`, an order's `GET /orders/:id/tracking` used by both the admin order detail and the customer's own order page) naturally shows "no location available" without needing its own separate check — deliberately left alone rather than duplicating the gate on every consumer.
- **`AgenciesService.hasFeature(agencyId, featureKey)`** is the new general-purpose helper for this kind of real backend gate — reuse it (not a fresh ad hoc check) for the next feature/add-on that needs one.

### `deliveryPro` (feature key unlocked: `deliveryPro`)
- **What it should do**: unlock Delivery Pro's assisted assignment (ranked agent suggestions in `AssignAgentDialog`) and nearest-drop (distances in `DeliveryRun`, delivery portal, and stops sorted so each is the nearest to the one before; changing the order by hand is on every plan), and make agent location sharing mandatory instead of opt-in while active. See `superpower/2026-09-15-0500-delivery-pro-mvp.md` for the full feature writeup — this row is gating only.
- **Bundled with `liveTracking`**: add-ons can now unlock more than one feature key at once (`AddOn.features: string[]`, see §"Add-ons can now bundle multiple features" below) — the agency's actual "Delivery Pro" add-on row has `features: ["deliveryPro", "liveTracking"]`, so buying it also turns on the live-tracking map/location-sharing UI without a separate purchase. Don't assume `deliveryPro` and `liveTracking` are independent for a real agency just because they're independent *feature keys* — check what a given add-on's `features` array actually contains.
- **Enforced, backend** (real server-side checks, not just hidden UI):
  - `OrdersService.getAssignmentSuggestions` and `getActiveOrdersByProximity` (`GET /orders/:id/assignment-suggestions`, `GET /delivery/active-by-proximity`) both call a private `assertDeliveryProEnabled()` helper (same `AgenciesService.hasFeature()` pattern as `liveTracking`), throwing `DELIVERY_PRO_NOT_ON_PLAN` if the add-on is off.
  - `DeliveryController.updateLocation` (`PATCH /delivery/location`) now accepts **either** `liveTracking` **or** `deliveryPro` — an agency that only bought Delivery Pro (never the standalone live-map add-on) still needs agents to be able to write their location, since Delivery Pro's own features depend on that same write path.
- **Enforced, frontend**:
  - `AssignAgentDialog.tsx` fetches suggestions whenever the dialog is open; if the query errors (add-on off) it silently falls back to the original plain agent picker — no separate "not enabled" message needed since the picker was always there.
  - `DeliveryRun.tsx` only asks for distances when `features.deliveryPro` is on (avoids firing a request that would just 409 otherwise).
  - `LocationSharingToggle.tsx` + `useDeliveryLocationSharing`: when `deliveryPro` is on, sharing auto-enables on login and the UI shows a status badge instead of a switch — the agent can't turn it off from here (see the hook's own comment for why a failed geolocation attempt still doesn't flip it back off). Plain `liveTracking` (without `deliveryPro`) keeps the original opt-in switch.
- **Customer/admin coordinate entry** (not the add-on gate itself, but load-bearing for it to be useful): `User.location` is set via the existing `PATCH /users/me` (customer self-service, `DeliveryLocationNotice.tsx` on the order page) or `PATCH /users/:id` / `POST /users` (admin, `CreateTenantUserDialog.tsx`'s consumer-role location picker) — both now use the shared `LocationPickerMap` (Leaflet/OpenStreetMap, no paid geocoding API). Admin editing an *existing* customer's location has no dedicated UI yet (only set-at-creation or customer self-service) — a known gap, not built since there's no general "edit customer profile" admin form at all yet, for any field.

### `managingPro` (feature key unlocked: `managingPro`)
- **What it should do**: unlock delivery-agent attendance (clock-in/out) and configurable performance targets, both admin- and agent-facing. See `superpower/2026-09-15-0700-managing-pro-mvp.md` for the full feature writeup — this row is gating only.
- **Enforced, backend** (real server-side checks): `AttendanceService` and `PerformanceTargetsService` each call their own private `assertManagingProEnabled()` (same `hasFeature()` pattern as `deliveryPro`/`liveTracking`) on every method, throwing `MANAGING_PRO_NOT_ON_PLAN` if the add-on is off.
- **Enforced, frontend**: the delivery portal's Attendance/My Targets cards and the admin's "Attendance & Targets" tab on `DeliveryAgentDetail.tsx` only render when `features.managingPro` is on.
- **Not bundled with anything by default** — unlike `deliveryPro` (which bundles `liveTracking`), `managingPro` is independent; an agency can have any combination of the three delivery/agent-related add-ons.

### `intelligencePro` (feature key unlocked: `intelligencePro`)
- **What it should do**: unlock the Intelligence Pro dashboard/report-generator admin section and the Insights tab on Today. See `superpower/` (latest Intelligence Pro entry) for the full feature writeup — this row is gating only.
- **Enforced, backend** (real server-side checks): `IntelligenceReportService.assertIntelligenceProEnabled()` and `IntelligenceActionsService.assertIntelligenceProEnabled()` (same `hasFeature()` pattern as `deliveryPro`/`managingPro`) gate every method — `GET/PATCH /intelligence/*` all throw `INTELLIGENCE_PRO_NOT_ON_PLAN` if the add-on is off.
- **Enforced, frontend**: the admin nav's "Intelligence" item and `/admin/intelligence` page are gated on `features.intelligencePro`; the Today queue's "Insights" rows only renders (and only fetches `/intelligence/actions`) when the feature is on.
- **Not bundled with anything by default** — independent of `deliveryPro`/`managingPro`/`liveTracking`, though its business/agent reports read Managing Pro's attendance/target data (and gracefully omit that section) when the agency also has `managingPro`.

### `deliveryPro` SLA / priority (extension, 2026-09-16)
- **What it should do**: unlock the Dispatch page (board, problems, figures by area), priority selection at assignment, and SLA delay detection. Bundled into the existing `deliveryPro` gate — no new feature key.
- **Enforced, backend**: `DeliverySlaService`'s own `assertDeliveryProEnabled()` gates `GET /delivery/ops-summary`, `exceptions` and `area-performance`; `DispatchBoardService` gates `GET /delivery/dispatch-board` and needs the `assignOrder` permission from a manager; the 10-minute delay-detection cron (`DeliverySlaService.sweepAllAgencies`) skips any agency without the add-on.
- **Enforced, frontend**: the "Dispatch" nav item shows with `deliveryPro` or `liveTracking`; each tab checks its own feature. `AssignAgentDialog`'s priority and date fields need `deliveryPro`, and for a manager the `setPriority` / `setExpectedDelivery` permission.

### `deliveryPro` delivery slots (extension, Increment 3, 2026-09-22)
- **What it should do**: let a customer propose a delivery window at placement, admin/manager confirm or adjust it. Bundled into the existing `deliveryPro` gate — no new feature key. See `superpower/2026-09-22-2034-delivery-pro-delivery-slots-increment-3.md` for the full writeup.
- **Enforced, backend**: `OrdersService.placeOrder` calls the same `assertDeliveryProEnabled()` every other Delivery Pro method uses, but only when `dto.requestedSlot` is actually present — an agency without the add-on can still place a plain order. Confirming/adjusting (`OrdersService.confirmSlot`) doesn't need its own gate: it's already behind the manager-permission system (a manager requires `managingPro`, and a slot can only exist on an order placed under `deliveryPro` in the first place).
- **Enforced, frontend**: the consumer-side "Request a preferred delivery window" toggle on `OrderCylindersForm.tsx` and the admin Today queue's "Delivery times" rows are both gated on `features.deliveryPro`.

### `managingPro` shifts / leave / absent (extension, 2026-09-16)
- **What it should do**: unlock shift definitions, shift assignment, late/absent/leave classification, and the daily auto-absent cron. Bundled into the existing `managingPro` gate — no new feature key.
- **Enforced, backend**: every new `AttendanceService` method (`createShift`/`listShifts`/`deleteShift`/`assignShift`/`markLeave`/`markAbsentees`) goes through the same `assertManagingProEnabled()` every existing method already used.
- **Enforced, frontend**: the Settings "Shifts" tab and the shift-assignment/mark-leave controls on `AttendanceHistoryCard` are gated on `features.managingPro`.

### `managingPro` warehouse-manager role (extension, 2026-09-22)
- **What it should do**: unlock creating/using `Role.MANAGER` accounts at all. Bundled into the existing `managingPro` gate — no new feature key. See `superpower/2026-09-22-0100-warehouse-manager-role-increment-1.md` for the full feature writeup — this row is gating only.
- **Enforced, backend** (real server-side checks, re-checked on every call, not just at creation): `UsersService.createTenantUser` throws `MANAGING_PRO_NOT_ON_PLAN` when creating a manager for an agency without the add-on; `UsersService.hasManagerPermission`/`assertManagerAllowed` — the gate behind every one of a manager's ~13 permitted actions — also re-verifies `managingPro` on every single check, so removing the add-on from an agency immediately cuts off an existing manager's actions, not just future manager creation (this second check was a real gap, found and fixed mid-build — see the superpower writeup).
- **Enforced, frontend**: the "Managers" nav item is gated on `features.managingPro` (`requiresFeature: "managingPro"`, same pattern as `deliveryPro`/`intelligencePro`'s nav items); `ManagersTable.tsx` also shows a locked-feature notice if `/admin/managers` is reached directly.
- **Separately, a Plan limit** (`limits.maxManagersPerWarehouse`, default 1) controls *how many* managers a warehouse can have once the add-on is on — distinct from whether the role exists at all.

### `managingPro` 2-step-verification approval workflow + audit trail (extension, Increment 2, 2026-09-22)
- **What it should do**: the `requiresApproval` flag on each of a manager's granted permissions actually does something — defers the action to a `PendingManagerAction` instead of running it, replayed once an admin approves. Also the append-only manager audit trail. Bundled into the same `managingPro` gate as the role itself (no separate check needed — a manager account can't exist without `managingPro` already on, per the row above, so every gated call site's existing `hasManagerPermission` re-check already covers this). See `superpower/2026-09-22-1948-warehouse-manager-role-increment-2.md` for the full writeup.
- **Enforced, backend**: every one of the ~10 gated service methods (`OrdersService.placeOrder/assignDeliveryAgent/confirmPickup/verifyAdmin/cancel`, `WarehousesService.transferStock/recordFactoryMovement/manualAdjustment`, `InventoryAdjustmentsService.adjust`, `UsersService.update`) checks `UsersService.managerActionRequiresApproval()` after its existing `assertManagerAllowed()` passes — real, not UI-only: a manager cannot bypass a `requiresApproval` flag by calling the API directly, and replay re-runs `assertManagerAllowed` against the actual manager (not the approving admin), so a permission revoked between submission and approval fails the approval too.
- **Enforced, frontend**: the Today queue's "Approvals" rows and `/admin/managers/[id]`'s Audit Trail tab are both admin-only (`showManagerApprovals = isAdmin && hasManagingPro`); the "My Requests" card is manager-only. `GET /manager-actions`, `PATCH /manager-actions/:id/approve|reject`, and `GET /audit-log` are all `@Roles(Role.ADMIN)` server-side — not just hidden nav.

### `intelligencePro` stock-out prediction / proactive insights (extension, 2026-09-16)
- Folded into the existing business report's insights/inventory section — no new gate needed, already behind `IntelligenceReportService.assertIntelligenceProEnabled()`.
- The new daily proactive-insight cron (`IntelligenceScheduler`) and stock-out prediction both skip any agency without `intelligencePro`.

### WhatsApp transactional messaging (planned, not built)
- Not yet modeled as an `AddOn` row or a feature key. When built: add a `whatsappNotifications` (or similarly named) feature key to `KNOWN_ADDON_FEATURE_KEYS`, create the actual send integration, and gate every place a transactional message would fire behind it.

## Add-ons can now bundle multiple features

As of 2026-09-15, an `AddOn` document is `features: string[]`, not a single `feature: string` — a "Delivery Pro" add-on can include `liveTracking` too, so a customer never has to buy the live-map add-on separately just to get what Delivery Pro already depends on. The utility portal's create/edit form (`AddOnFormDialog.tsx`) is a checkbox list now instead of a single dropdown.

**Backward compatibility**: add-ons created before this change only have the old singular `feature` field stored in Mongo — schema defaults don't retroactively backfill `features` on existing rows. Two independent fallback points handle this so no migration script was needed:
- `AddOnRepository`'s Mongoose impl normalizes every record it returns (`findAll`/`findById`/`create`/`update`/`setActive`) to a proper `features` array, falling back to `[feature]` — this covers the utility portal's own CRUD views.
- `AgenciesService.addOnFeatureKeys()` does the same fallback independently, because the agency-configuration resolution path populates `AddOn` via `.populate('activeAddOns.addOn')`, which bypasses the repository entirely.

Once every add-on has been re-saved through the utility portal at least once (which always writes `features`, never the legacy field), both fallbacks become dead code — safe to remove then, not urgent now.

## Adding a new gated feature/add-on

1. Add the key to `KNOWN_LIMIT_KEYS`/`KNOWN_FEATURE_KEYS` (plans) or `KNOWN_ADDON_FEATURE_KEYS` (add-ons) in `frontend/src/module/platform/plans/constant/planKeys.ts` / `frontend/src/module/platform/add-ons/constant/addOnFeatureKeys.ts`, plus a human label.
2. If it's a plan feature, add it to `DEFAULT_PLAN_SEED` in `backend/src/modules/plans/plans.service.ts` too, so the Free plan has an explicit value for it (missing keys resolve as falsy, which is usually fine, but explicit is clearer).
3. Find every place the feature should hide/restrict something, gate each with `agencyConfig.features.<key>` (or `?? true`/`?? false` matching whatever the sane default is while the config is still loading — mirror an existing gate above for the pattern).
4. Add a row to this file describing what's gated and where, in the same "What it should do / Enforced / Not enforced" shape as above — especially call out anywhere the gate is frontend-only vs. also backend-enforced, since that distinction matters for anyone reasoning about whether this is real access control or just UI polish.

### Day close and search: every plan (D-7, 2026-12-20)
- No plan gate. `/day-close` is for the admin only, apart from `/day-close/mine` for the agent. `/search` is for admin and manager and follows the same access rules as the lists.

### Agents take orders themselves: every plan (2026-12-29)
- No plan gate. The owner turns it on in Settings (`config.agentsCanTakeOrders`, off by default). `PATCH /orders/:id/take` checks it on the server; `DeliveryNearbyOrders.tsx` hides the button without it. Distances on Nearby Orders still need `liveTracking` or `deliveryPro`, because only those let an agent share their location. Without either, `getNearbyOrders` lists the newest order first and the card shows when it was placed. One person can have their own rule (`User.permissionOverrides`), so the server checks `resolvePermissions()`, never the setting alone.

### Agents give more than ordered: every plan (2026-12-30)
- No plan gate. The owner turns it on in Settings, What agents can do (`config.agentsCanSellExtra`, off by default). `PATCH /orders/:id/deliver` checks it on the server and refuses the extra without it (`DELIVERED_EXCEEDS_REMAINING`); `DeliverySteps.tsx` then stops the count at what is left to deliver. One person can have their own rule (`User.permissionOverrides`), so the server checks `resolvePermissions()`, never the setting alone.
- Collecting udhar (`config.agentsCanCollectUdhar`, **on** by default) works the same way: no plan gate, `POST /ledger/customers/:id/collect` checks `resolvePermissions()` (`COLLECTING_UDHAR_OFF`), `TruckPage.tsx` hides the button, also when the plan has no `udharManagement`.
- Loading spare cylinders without an order (`config.agentsCanLoadSpare`, off by default) works the same way: no plan gate, `PATCH /delivery/load-spare` checks `resolvePermissions()` (`SPARE_LOAD_NOT_ALLOWED`), `TruckPage.tsx` hides the button.

### Agents complete orders themselves: every plan (2026-12-30)
- No plan gate. The owner chooses in Settings, What agents can do (`config.agentCompleteMode`: `off` by default, `approval`, `allowed`). `PATCH /orders/:id/complete-mine` checks it on the server; `CompleteMyOrder.tsx` shows nothing when it is off. One person can have their own rule (`User.permissionOverrides`), so the server checks `resolvePermissions()`, never the setting alone.
- Collecting empties from a customer without a phone (`config.pickupWithoutPhoneMode`, `approval` by default, `allowed`, `off`) works the same way: no plan gate, `POST /pickup-requests` with `noPhone` checks `resolvePermissions()` (`PICKUP_WITHOUT_PHONE_OFF`), `RequestPickupDialog.tsx` hides the switch when it is off. The office answers on `PATCH /pickup-requests/:id/answer`; a manager needs `completeDelivery` without "needs approval".

### Customers cancel their own order: every plan (2026-12-30)
- No plan gate. The owner can turn it off in Settings, What customers can do (`config.customersCanCancel`, on by default). `PATCH /orders/:id/cancel-mine` checks it on the server; `CancelMyOrder.tsx` then shows "call your agency" instead. One person can have their own rule (`User.permissionOverrides`), so the server checks `resolvePermissions()`, never the setting alone.

### Faulty cylinders: every plan (2026-12-30)
- No plan gate: it is about safety. `config.problemReportDays` (Settings, What customers can do; default 7) is how long a customer can report one. The backend checks it in `CylinderProblemsService.report`.
- A manager needs `assignOrder`. Money back is for the owner only.
