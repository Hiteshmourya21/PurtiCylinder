> **Archived (2026-12-13).** Historical reference only: current plan is `ROADMAP.md`, current state `todo.md`. Kept at this path because code comments cite it.

# PurtiCylinder — Future Improvements & Feature Roadmap

This document captures the feature/architecture backlog surfaced while auditing the current codebase against `Refrence/meradhanda-frontend` and `Refrence/MeraDhandaApp`. It's organized by theme, roughly in priority order within each theme. Items marked **(requested)** came directly from the brief; the rest are suggestions worth considering alongside them.

## Progress so far

- **Done**: Phase 0 (secret rotation/`.env` untracked), Phase 1/2 (NestJS backend foundation), Phase 3 (Next.js frontend foundation), Phase 4 (admin portal fully built out — Customers, Orders, Delivery Agents, Warehouses, Settings, plus remote per-agency theming). See `backend/backend.md` and `frontend/frontend.md` for what each actually contains — `frontend/frontend.md` §10 has the full feature-by-page inventory.
- **Verified live, end-to-end**, against a real database (login → order lifecycle → udhar credit charge → repayment): this surfaced and fixed five real backend bugs (an `AgencyConfig` sub-schema that never applied its defaults, a `passwordHash` leak in the create-user response, Mongoose's `Map` type rejecting the "14.2" cylinder-size key, a transaction-deadlock that was silently double/triple-charging a customer's udhar balance on retry, and — the big one — every `@Prop({ type: Types.ObjectId, ... })` across every schema silently degrading to `Mixed` instead of `ObjectId`). All fixed; see `backend/backend.md` §12 for the details and the reasoning, since the same mistakes are easy to reintroduce.
- **Also done** (post-demo feedback round): per-customer udhar limit input + over-limit alerting; two-step order verification (customer confirms receipt, admin verifies to close out the order) with non-blocking delivery-time udhar checks and a `pendingRepaymentAmount` held until admin verification; empty-cylinder workflow redesign (customers only ever see one combined cylinder count — the filled/empty split is agent/admin-only bookkeeping — plus standalone "collect empties from any customer" / "return empties to any warehouse" agent actions); live delivery-agent tracking map showing every agent's full order queue and a route line to their active delivery, with a single-active-delivery-per-agent constraint (pickup many, deliver one at a time); warehouse-movement filtering (warehouse + date range) fixed; invoice/receipt UI redesigned to look like a real bill; and an **Action Center ("POS mode")** admin page — one screen listing every order needing assignment or verification and every low-stock cylinder type, each with its action inline.
- **Also done** (2nd post-demo feedback round): delivery OTP verification (generated on order placement, visible only to admin/customer, required to record a delivery/partial-delivery, regenerated on every partial delivery); empty-cylinder pickup turned into a request/approve flow (agent requests by cylinder type, customer approves/declines from their own portal, approval collects whatever the customer actually has of that type); customer price overrides now prefill with the agency default instead of showing blank fields; Action Center restock dialog shows live source/destination warehouse stock; customer-detail Trends tab and delivery-agent Performance tab (charts); an Advanced Analytics section on the dashboard comparing the current period to the immediately preceding one; admin can disable/enable login for any customer or agent; and a general UI pass (card hover-lift, route-change transitions, staggered/pulsing Action Center). Also found and fixed a **systemic Mongoose bug**: several schemas' object-map fields (`User.filledInventory`/`emptyInventory`/`cylinderPrices`, `Warehouse` stock, `Agency` config/overrides, `Plan` limits/features, `FactoryMovement` changes, `OrderEvent` metadata) were silently stripped to `undefined` by Mongoose's default `minimize: true` once empty — fixed by setting `minimize: false` on every affected schema. This was already crashing the new pickup-request flow for any brand-new user; see `backend/backend.md` for the write-up.
- **Done**: Phase 6, the **Utility Portal** (`/utility`) — a fully isolated 4th portal (own auth wrapper/Redux slice/token storage/axios client, mirroring `/admin`/`/user`/`/delivery` exactly) for platform staff to: register new agencies (reuses the same provisioning transaction as self-serve signup, without issuing tokens); create/edit/soft-deactivate Plans (billing period, price, a curated fixed set of limit/feature keys — not an arbitrary JSON editor); create/edit/soft-deactivate Add-ons (a new concept distinct from Plans — a paid extra that unlocks one specific feature, e.g. `liveTracking`, independent of an agency's plan); and suspend/reactivate/soft-delete (archive) an agency. Suspending an agency blocks its users' login/refresh with `AGENCY_SUSPENDED`, mirroring the existing per-user `isActive` check exactly — never destructive, nothing is ever hard-deleted. The agency detail page's plan section deliberately **couples** plan-assignment and plan-editing in one panel (pick a different plan via a select, or edit the currently-assigned plan's fields inline with a "Save Plan Changes" button) — a departure from the reference project's fully decoupled pattern, per explicit request. `GET /agency/configuration` (tenant-facing) now automatically folds in any active add-ons' unlocked features. See `backend/backend.md`/`frontend/frontend.md` for the full route/file list.
- **Done**: the previously-deferred `/admin` "My Plan" page (plan name/billing/price, a usage bar per limit against a new `GET /analytics/usage` endpoint, which features are included, active add-ons) — plus the plan features toggleable from the utility portal are now actually **enforced** in the tenant UIs (multiWarehouse/analyticsExport/whiteLabel/udharManagement all hide the relevant UI when off; `smsNotifications` renamed to `pushNotifications`, enforcement deferred until the mobile app exists). Full breakdown of what's gated where — and what's explicitly *not* enforced yet (most of this is frontend-only) — lives in `featureGating.md`, kept live going forward. Also: the three tenant portals' login pages now cross-link to each other, and every tenant shell shows the logged-in user's own agency name (sidebar, mobile nav, browser tab title) instead of a hardcoded app name.
- **Done**: `liveTracking` add-on gating — the admin's "Live Tracking" nav item/map and the delivery agent's location-sharing toggle now hide when the add-on isn't active (defaulting hidden while config loads, unlike base-plan features), and `PATCH /delivery/location` hard-rejects with `LIVE_TRACKING_NOT_ON_PLAN` via a new reusable `AgenciesService.hasFeature()` gate — the first feature besides `whiteLabel` with real backend enforcement, not just a hidden button. Live-tested end-to-end (blocked → add-on assigned → allowed → add-on removed → blocked again). See `featureGating.md`'s `liveTracking` section.
- **Next up**: Phase 5.5 (port the old App's consumer + delivery-agent screens into `/user` and `/delivery` portals), or closing the remaining "not enforced yet" gaps listed in `featureGating.md` (several export/theme endpoints still have no server-side check to match their hidden UI) — see the Phased Roadmap below for the full sequence.

## 0. Security & correctness fixes (do first, independent of the revamp)

These are bugs/vulnerabilities found in the current backend that should be fixed regardless of when the larger revamp happens:

- Rotate `MONGO_URL` credentials and `JWT_SECRET` — both are committed to git history in `.env` at the repo root, and add `.env` to `.gitignore` (currently only a literal `env/` folder is excluded).
- Add auth to `POST /api/orders` (currently fully public) or delete it — it duplicates the properly-authenticated `POST /api/users/order`.
- Re-enable `protect` on `/api/analytics/*` and add ownership/agency checks — currently anyone can pull any consumer/agent's PII, credit, and inventory by ID.
- Add agency-scope checks to `GET /api/customers/:customerId`, `adminController.assignDeliveryAgent`, and `setOrderStatus` — currently vulnerable to cross-tenant IDOR.
- Add `authorize("delivery_agent")` to `GET /api/delivery/orders/assigned`.
- Fix the broken aggregations/reports (`getDeliveryReport`, `getConsumerUsageReport`, delivery-agent dashboard's `truckInventory` lookup — all reference fields that don't exist on the schema).
- Record a `CylinderTransaction` on `partial-delivery`, not just full `delivered`.
- Remove dead fields (`Order.payment`), dead code blocks, and the commented-out `updateCreditScore` DB write.
- Add rate limiting to `/auth/login` and `/auth/register`; close the "self-register as admin for any agency" hole.

## 1. Multi-warehouse support (requested)

Today, "inventory" is just `{filled, empty}` maps on the admin's own `User` document — there's no real Warehouse entity. Plan:
- New `Warehouse` model: `agency`, `name`, `address/location`, `cylinderStock: {filled, empty}` per cylinder type, `isDefault`.
- `Order` gains a `sourceWarehouse` ref; delivery-agent inventory operations debit/credit a specific warehouse, not a flat admin field.
- `FactoryMovement` targets a specific warehouse.
- Admin UI: warehouse switcher/list, per-warehouse stock view, inter-warehouse transfer flow.
- Reports become warehouse-aware (stock-by-location, low-stock alerts per warehouse).

## 2. Custom plans & feature-based access (requested)

**User's spec for the utility portal, captured for when we get there** (deprioritized until then — see Progress so far):
1. Register a new agency.
2. Create plans configurable by billing period (monthly/quarterly/annual), with limits and feature restrictions.
3. Create paid **add-ons** — separate from plans — that unlock a specific feature (e.g. live tracking) for a configurable price and billing duration.
4. Disable/delete an agency, a plan, or an add-on.

A `Plan`/`PlansModule` skeleton already exists in the backend (`Agency.plan` ref, `planOverrides`) — the add-on concept above is new and distinct from a plan: a plan is the base subscription tier, an add-on is an opt-in paid extra layered on top, each independently priced/billed and independently enable/disable-able per agency.

Mirrors the reference project's utility-portal plan editor:
- New `Plan` model (owned by the utility/platform portal): `name`, `limits` (open-ended JSON — max warehouses, max delivery agents, max consumers, max orders/month, etc.), `features` (open-ended JSON flags — e.g. `multiWarehouse`, `smsNotifications`, `analyticsExport`, `whiteLabel`).
- `Agency` gains a `plan` ref (+ optional per-agency override JSON, same pattern as the reference's per-business settings override).
- A `GET /me/configuration`-style endpoint resolves plan + overrides into an effective config object; **frontend branches on resolved config, never a hardcoded plan-code check** — same discipline as the reference project.
- Utility portal gets a plan CRUD UI (`PlanConfigEditor`/`PlanFeaturesEditor` pattern) to create/edit plans and assign them to agencies.
- Feature-gated nav: hide whole sections (e.g. multi-warehouse switcher, analytics export) when the plan doesn't include them — client-side is UX only, backend must re-check the plan on every gated endpoint.

## 3. Utility portal (requested)

A new, fully isolated portal (own login, own Redux/state slice, own token storage, own API client — see reference §2–3) for platform operators (you, not the agency admins) to:
- Register new agencies, and suspend/delete existing ones.
- Manage plans and add-ons (create, edit, disable, delete) and assign them to agencies (see §2).
- View platform-wide metrics (active agencies, orders/day, revenue, churn).
- Impersonate/support-mode into an agency for troubleshooting (reference project has a "Support Mode" banner pattern for exactly this).
- Manage global config: cylinder-type master list, default pricing templates, i18n string overrides, theme defaults.

## 4. Frontend revamp — unify admin/user/delivery/utility (requested)

Rebuild the frontend on the reference architecture (see the migration plan for full detail — this section is the "what," not the "how"):
- One portal per URL prefix (`/admin`, `/user`, `/delivery`, `/utility`), each with its own AuthWrapper, provider composition, and (if state-shape differs enough) Redux slice — following the reference's proven "isolated portal via pathname branch" pattern rather than fighting Next.js route groups for role separation.
- Shared UI primitives (Button/Input/Modal/Table/Card/Badge) instead of the current copy-pasted Tailwind classes — kills the biggest maintenance cost in the current codebase.
- One axios client + one React Query wrapper layer per portal, replacing today's duplicate/inconsistent instances.
- i18n (Hindi/English) using the reference's lightweight literal-string-fallback approach — no missing-key risk, minimal setup cost.
- Configurable theming (light/dark + brand colors), remotely resolvable per agency for future white-labeling.

## 5. Move App → WebView shell (requested, last step)

- Delete the mall-app leftovers (`assets/mall/`, `assets/Offer_images/` if truly unused, stray PDFs) and the "mallyatra" naming.
- Port the consumer + delivery-agent screens' *logic* (order placement, status flow, inventory forms, dashboards) into the new unified frontend as the `/user` and `/delivery` portals — not as a separate codebase.
- Rebuild `App/` as a thin bare-RN WebView shell modeled on `Refrence/MeraDhandaApp`: typed bridge protocol (web↔native postMessage), encrypted token storage (MMKV+Keychain), push notifications (Firebase+Notifee) relayed into web via the bridge, hardware back → `webview.goBack()`, OTA update channel for JS-only fixes.
- This is explicitly the **last** implementation phase — ship everything as responsive web first, wrap it once the web app is stable.

## 6. i18n & configurability (requested, cross-cutting)

- Adopt the reference's literal-string `t("English text")` fallback pattern for both frontend and (new) backend error messages — guarantees no raw/missing-key strings.
- `Locale` stored server-side on `User`/agency-level default, client-side fallback via localStorage, same layering as the reference (`LocaleProvider` → `AuthWrapper` overrides once authenticated).
- Dual Google Font strategy (Latin + Devanagari) so mixed Hindi/English labels render correctly with zero per-locale font logic.
- "Configurable" beyond language: cylinder types, pricing formulas, credit rules, and order statuses should become agency-level config rather than hardcoded enums/constants, so onboarding a new agency doesn't require a code change.

## 7. Suggested add-ons (beyond what was explicitly requested)

**Notifications & communication**
- Push notifications (FCM) for order status changes, low-stock alerts, payment reminders.
- SMS/WhatsApp Business API integration for delivery confirmations and OTPs (very common expectation in this market segment).
- In-app notification center (the reference project's poll-based pattern — 30–60s while focused — is simple and proven).

**Delivery tracking & operations**
- ~~Live delivery-agent location tracking during an active delivery~~ — done (opt-in toggle, `isSecureContext`-gated; map shows agent + full order queue + route to active destination).
- Delivery slot scheduling (customer picks a time window) instead of best-effort same-day dispatch.
- Route optimization / batch assignment when an admin assigns multiple orders to agents.
- Driver clock-in/out and per-shift performance metrics (deliveries/hour, on-time rate).

**Alerts & monitoring**
- ~~Low-stock alerts per warehouse/cylinder-type~~ — surfaced in the Action Center; still worth a push/toast alert (not just an on-page list) once notifications go beyond in-app polling.
- ~~Credit-limit-exceeded alerts to admin~~ — done (delivery-time non-blocking check + completion-blocking check, both surfaced to admin). Still open: a proactive "customer approaching their limit" warning, rather than only at/over.
- Cylinder-safety/AMC/inspection-date tracking per physical cylinder (if cylinders are serialized) with expiry alerts — relevant for regulatory compliance in the LPG/gas distribution space.
- SLA-based delivery delay alerts (order sat in `pending`/`assigned` too long).

**Commerce & billing**
- GST-compliant tax invoicing with proper invoice numbering sequences (a real compliance requirement for gas distribution in India).
- Payment gateway integration (Razorpay/PayU) for online prepayment, not just cash/UPI-on-delivery.
- Subscription/auto-refill plans for consumers (e.g. "refill every N weeks").
- Loyalty/wallet/referral program for consumer retention.
- Dispute/refund workflow for delivery issues.

**Platform & ops**
- Audit log for admin actions (price changes, credit overrides, order reassignment) — useful for both compliance and support.
- Agency self-serve onboarding flow (currently `register-agency` exists on the backend with no frontend form).
- White-label branding per agency (logo/colors), gated behind the plan system in §2.
- Data export (CSV/PDF) for reports — admin currently has no way to export anything.
- Basic analytics/BI dashboard for platform operators (utility portal) — orders/revenue trend across all agencies.

**Engineering hygiene**
- API request validation (Zod/Joi) at the backend boundary — currently nothing validates `req.body`.
- Automated tests (currently zero on backend and frontend) — start with the money/inventory-mutation code paths, since those are the highest-cost-of-bug areas.
- CI pipeline (lint + test + build) — currently none exists for backend or frontend.
- `.env.example` files for both backend and frontend documenting required variables without secrets.
- API versioning (`/api/v1/...`) before opening up the utility portal / any external integrations.

## 8. Suggested phase ordering

1. **Security fixes** (§0) — independent, backend-only, do immediately.
2. **Backend revamp**: warehouse model, plan/feature-flag model, i18n-ready error responses, validation layer, fix broken aggregations, agency-scope enforcement everywhere.
3. **Frontend revamp**: shared UI primitives + provider architecture + i18n, starting with the existing admin portal (lowest risk, matches existing users) before adding user/delivery/utility portals.
4. **Port consumer + delivery-agent experiences** into the new frontend as `/user` and `/delivery` portals; retire the standalone Expo screens' business logic (keep the app shell around only long enough to redirect users to the web app, or ship a WebView-wrapped update).
5. **Utility portal** — plan/agency management, once the plan/feature-flag backend exists.
6. **App → WebView shell** (last, per the brief) — thin bare-RN wrapper around the now-unified web frontend.
7. **Add-ons** (§7) — layer in incrementally based on which agencies/customers actually ask for them; the plan/feature-flag system from §2 is what makes this safe to do per-agency rather than all-or-nothing.
