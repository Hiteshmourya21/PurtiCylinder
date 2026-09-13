# Feature & Add-on Gating — What Hides/Restricts What

Living reference for every Plan feature and Add-on this app actually enforces in the UI. Update this file whenever a new gated feature/add-on is added, or an enforcement point moves — it's the single place to check "what does toggling X actually do?" before assuming a plan/add-on change has any effect.

Feature/add-on keys are defined once and reused everywhere:
- Plan limits: `backend/src/modules/plans/plans.service.ts` (`DEFAULT_PLAN_SEED`), curated list in `frontend/src/module/platform/plans/constant/planKeys.ts` (`KNOWN_LIMIT_KEYS`).
- Plan features: same two files (`KNOWN_FEATURE_KEYS`).
- Add-on-unlocked features: `frontend/src/module/platform/add-ons/constant/addOnFeatureKeys.ts` (`KNOWN_ADDON_FEATURE_KEYS`).

All gating reads the resolved `features`/`limits` from `GET /agency/configuration` (admin/user/delivery portals each have their own bound hook: `useAgencyConfigurationApi`, `useUserAgencyConfigurationApi`, `useDeliveryAgencyConfigurationApi`). This resolution already folds in per-agency plan overrides AND any active add-ons (see `AgenciesService.resolveFeaturesWithAddOns`) — nothing downstream needs to know whether a feature came from the base plan, an override, or an add-on.

**Convention**: gating is frontend-only (hide the affordance) except where explicitly noted as backend-enforced too. A client-side hide is UX, not security — anyone hitting the raw API can still call a "hidden" endpoint; add a real backend check before treating any of these as an access-control boundary.

## Plan features

### `multiWarehouse`
- **What it should do**: agency can only ever have the one warehouse it started with; no way to add more.
- **Enforced**: `frontend/src/module/warehouses/component/WarehousesGrid.tsx` — the "Add Warehouse" button/dialog is hidden once the agency already has a warehouse and `multiWarehouse` is off; shows an upgrade message instead. (Pre-existing since Phase 4b — already correct, not touched in this pass.)
- **Not enforced**: nothing stops the backend `POST /warehouses` route itself. Add a plan check there if this ever needs to be a hard limit rather than a UI nicety.

### `analyticsExport`
- **What it should do**: hide every CSV export button.
- **Enforced** (frontend only): `CustomersTable.tsx`, `OrdersTable.tsx`, `module/warehouses/component/MovementsTable.tsx`, `module/transactions/component/TransactionsTable.tsx` — each `ExportCsvButton` is conditionally rendered behind `features.analyticsExport`.
- **Not enforced**: the export endpoints themselves (`/users/export`, `/orders/export`, `/warehouses/movements/export`, `/ledger/transactions/export`) have no plan check — someone with the URL and a valid token can still fetch the CSV directly.

### `whiteLabel`
- **What it should do**: hide the branding/theme customization UI.
- **Enforced**: `module/settings/component/SettingsPage.tsx` — the "Branding" tab (and its content, `BrandingSettings.tsx`) only renders when `features.whiteLabel` is on.
- **Also backend-enforced**: `AgenciesService.updateTheme()` already throws `WHITE_LABEL_NOT_ON_PLAN` if the feature is off, regardless of what the frontend shows — this one has a real server-side check, not just a hidden button.

### `udharManagement`
- **What it should do**: hide everything related to udhar/credit tracking.
- **Enforced** (frontend only), by surface:
  - Admin dashboard: "Udhar Outstanding" KPI (`module/dashboard/component/DashboardOverview.tsx`) and the "Customers with outstanding udhar" alert (`AlertsCard` in `DashboardTables.tsx`, via a `showUdhar` prop).
  - Admin nav: "Transactions" (`/admin/transactions`) is **no longer gated by `udharManagement`** — it was repurposed from a udhar-only ledger view into a general payments feed (`GET /orders/payments`, sourced from `Order.paymentHistory` across every method: cash/UPI/card/credit) so agencies without credit management still see their actual cash/UPI/card collections. It defaults to payments on admin-verified/completed orders, with a filter to also see agent-collected-but-not-yet-admin-verified ones. Credit-method rows simply never occur for a `udharManagement`-off agency, since `CompleteDeliveryDialog` already hides that payment option.
  - Customer detail (`CustomerDetail.tsx`): "Udhar Balance" KPI, `LedgerStatementCard`, `UdharLimitForm` all hidden.
  - Customers list (`CustomersTable.tsx`): "Udhar Balance" column hidden.
  - Settings (`AgencyConfigForm.tsx`): "Default udhar limit for new customers" field hidden.
  - Order detail (`OrderDetail.tsx`): the "over udhar limit, can't complete" warning is suppressed (the backend's actual completion-block check is untouched — see below).
  - Delivery portal (`CompleteDeliveryDialog.tsx`): "Credit (Udhar)" payment-method option hidden; the method defaults to `cash` instead of `credit` once the agency's config resolves.
  - User portal: "Udhar Balance" KPI (`UserDashboard.tsx`) hidden; "Udhar & Payments" nav item hidden (`module/shell/constant/userNavigation.ts`); the `/user/udhar` page (`UdharStatement.tsx`) shows a locked-feature notice if reached directly.
- **Not enforced / deliberately left alone**: the backend's ledger/credit machinery (`LedgerService`, `OrdersService.chargeOrderToCredit`, the udhar-limit check in `OrdersService.verifyAdmin`) keeps working exactly as before. If an agent picks "Cash"/"UPI"/"Card" (the only options left once this feature is off), no credit ever gets charged, so the dormant backend logic never actually fires in practice — but it has NOT been touched, and nothing prevents a raw API call from still using `method: "credit"`. If a future request wants udhar to be truly unavailable (not just hidden), that check needs to move server-side too.
- **Payment-method breakdown chart** (`PaymentBreakdownChart` on the dashboard) is deliberately **not** gated — it reports on payment methods actually used historically, which is a different concern from whether the agency currently has udhar management turned on.

### `pushNotifications` (renamed from `smsNotifications`)
- **What it should do**: nothing yet — enforcement is deferred until the mobile app exists to receive push tokens (per explicit instruction). Renamed now so the key/label are correct going forward; existing agencies whose Plan document still has the old `smsNotifications` key are unaffected (that key is just ignored — `resolveEffectiveConfig` returns whatever keys are present, and nothing reads `smsNotifications` anymore).
- **Related, NOT plan features**:
  - Onboarding email — planned via Brevo, not a feature flag.
  - WhatsApp transactional messaging — planned as a future **add-on** (see below), not a plan feature.

## Add-ons

### `liveTracking` (feature key unlocked: `liveTracking`)
- **What it should do**: hide the admin's live-tracking map and stop delivery agents from being able to share their location, when the agency doesn't have this add-on.
- **Enforced, frontend**:
  - Admin nav: "Live Tracking" item hidden (`module/shell/constant/navigation.ts`, `requiresFeature: "liveTracking"`, `featureDefault: false` — this one defaults to hidden while loading, unlike `udharManagement`'s default-shown, since it's an opt-in paid add-on almost no agency starts with). The page itself (`module/deliveryTracking/component/LiveTrackingMap.tsx`) also shows a locked-feature notice if reached directly.
  - Delivery portal: the location-sharing toggle (`module/shell/component/LocationSharingToggle.tsx`, driven from `DeliveryShell.tsx`) is hidden entirely when the add-on is off, and `useDeliveryLocationSharing` refuses to turn sharing on (and ignores a stale "was on" from localStorage) when not allowed — so it can't get stuck retrying into the backend's rejection below.
- **Enforced, backend** (this one has a real server-side check, not just a hidden button): `DeliveryController.updateLocation` (`PATCH /delivery/location`) calls `AgenciesService.hasFeature(agencyId, 'liveTracking')` first and throws `LIVE_TRACKING_NOT_ON_PLAN` if it's off — mirrors the existing `WHITE_LABEL_NOT_ON_PLAN` pattern on `updateTheme`. Since this blocks the only place `User.currentLocation` ever gets written, every *read* path (the admin map's `GET /delivery/active-agents`, an order's `GET /orders/:id/tracking` used by both the admin order detail and the customer's own order page) naturally shows "no location available" without needing its own separate check — deliberately left alone rather than duplicating the gate on every consumer.
- **`AgenciesService.hasFeature(agencyId, featureKey)`** is the new general-purpose helper for this kind of real backend gate — reuse it (not a fresh ad hoc check) for the next feature/add-on that needs one.

### WhatsApp transactional messaging (planned, not built)
- Not yet modeled as an `AddOn` row or a feature key. When built: add a `whatsappNotifications` (or similarly named) feature key to `KNOWN_ADDON_FEATURE_KEYS`, create the actual send integration, and gate every place a transactional message would fire behind it.

## Adding a new gated feature/add-on

1. Add the key to `KNOWN_LIMIT_KEYS`/`KNOWN_FEATURE_KEYS` (plans) or `KNOWN_ADDON_FEATURE_KEYS` (add-ons) in `frontend/src/module/platform/plans/constant/planKeys.ts` / `frontend/src/module/platform/add-ons/constant/addOnFeatureKeys.ts`, plus a human label.
2. If it's a plan feature, add it to `DEFAULT_PLAN_SEED` in `backend/src/modules/plans/plans.service.ts` too, so the Free plan has an explicit value for it (missing keys resolve as falsy, which is usually fine, but explicit is clearer).
3. Find every place the feature should hide/restrict something, gate each with `agencyConfig.features.<key>` (or `?? true`/`?? false` matching whatever the sane default is while the config is still loading — mirror an existing gate above for the pattern).
4. Add a row to this file describing what's gated and where, in the same "What it should do / Enforced / Not enforced" shape as above — especially call out anywhere the gate is frontend-only vs. also backend-enforced, since that distinction matters for anyone reasoning about whether this is real access control or just UI polish.
