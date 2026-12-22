# PurtiCylinder Frontend — Architecture & Features

_Rewritten 2026-09-12 as part of the SaaS revamp (Phase 3: foundation, Phase 4: admin portal + remote theming). Phase 4b–4e (same week) built out the demo-readiness feature set: search/filters/pagination everywhere, notifications, order timeline + live tracking, on-demand invoices, inventory-movement audit trail, an admin-wide transactions ledger, a BI-style dashboard, an admin live-tracking map, and — the big one — the `/user` (customer) and `/delivery` (agent) portals from scratch. Phase 4f (2026-09-13), driven directly by live-testing feedback on 4b–4e, reworked the order/payment/verification flow — see §10a. This replaced the original Create React App admin-only frontend in place — see git history before 2026-09-12 for the old implementation. Kept up to date as later phases land — see the "Progress so far" note in `futureImprovement.md` for the current phase._

## 1. Tech Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router), TypeScript, Turbopack |
| UI | Tailwind CSS v4, shadcn/ui (Radix UI primitives, "Nova" preset) |
| Icons | lucide-react |
| Charts | recharts (dashboard) |
| Maps | react-leaflet + OpenStreetMap tiles (admin live tracking) |
| Server state | TanStack Query v5 |
| Client/session state | Redux Toolkit — one slice per portal's session |
| Forms | React Hook Form + Zod |
| HTTP | axios — one instance per portal (see §5) |
| Toasts | sonner |
| Theme | next-themes (light/dark, class-based) + remote per-agency branding (§8) |

## 2. Why This Was Rewritten

The original CRA admin frontend had two duplicate axios clients, no shared UI primitives, an implicit/fragile auth-state mechanism (a React Query cache key populated by render-order coincidence), and a whole unrelated leftover "MallMart" scaffold still sitting in the tree. See git history and `futureImprovement.md` for the full audit. This rewrite also lays the groundwork for the planned admin/user/delivery/utility multi-portal architecture.

## 3. Portal Architecture

**One URL prefix per portal, each fully isolated**: its own auth wrapper, its own Redux slice, its own token storage keys, its own axios instance. `/admin`, `/user` (customer), and `/delivery` (delivery agent) are all built as of Phase 4d; `/utility` (agency/plan management) is not yet built — see `futureImprovement.md`.

This isolation is not just architectural tidiness — it's load-bearing for the product's actual use case. An admin, a customer, and a delivery agent are frequently the same person testing a demo (or three different people) in the same browser, in different tabs, at the same time. Because each portal's token lives under its own `localStorage` key (`pc_admin_*`, `pc_user_*`, `pc_delivery_*`) and goes through its own axios instance, logging into `/delivery` in one tab never clobbers an active `/admin` session in another.

**Deliberate simplification vs. the reference project**: the reference project gates portal isolation via a manual `pathname.startsWith(...)` branch inside one global `providers.tsx`, because their setup needed the whole provider tree to conditionally mount. We use Next.js App Router's native nested layouts instead (`app/admin/(protected)/layout.tsx` wraps only admin's protected routes in `AdminAuthWrapper`, and `/user`, `/delivery` mirror that exactly) — the reference's manual-branch pattern was a workaround for a constraint we don't have, not a deliberate architectural win worth copying.

```
src/app/
  layout.tsx              RootLayout: fonts (Inter, Plus Jakarta Sans, Noto Sans Devanagari), <Providers>
  providers.tsx            composition root: Redux, TanStack Query, ThemeProvider, LocaleProvider
  page.tsx                 "/" — landing page (thin, see below)
  admin/
    login/page.tsx
    (protected)/
      layout.tsx            AdminAuthWrapper (+ RemoteThemeApplier) + AdminShell
      dashboard/page.tsx
      customers/page.tsx, customers/[id]/page.tsx
      delivery-agents/page.tsx, delivery-agents/[id]/page.tsx
      orders/page.tsx, orders/[id]/page.tsx
      warehouses/page.tsx           tabs: warehouse grid + inventory movements
      transactions/page.tsx
      tracking/page.tsx             live map of active delivery agents
      settings/page.tsx
  user/
    page.tsx                 "/user" — redirects to /user/login or /user/dashboard
    login/page.tsx
    (protected)/
      layout.tsx            UserAuthWrapper (+ RemoteThemeApplier) + UserShell
      dashboard/page.tsx
      order/page.tsx                browse cylinder types + place an order
      orders/page.tsx, orders/[id]/page.tsx
      udhar/page.tsx
      account/page.tsx
  delivery/
    page.tsx                 "/delivery" — redirects to /delivery/login or /delivery/orders
    login/page.tsx
    (protected)/
      layout.tsx            DeliveryAuthWrapper (+ RemoteThemeApplier) + DeliveryShell
      orders/page.tsx, orders/[id]/page.tsx, orders/[id]/deliver/page.tsx
      truck/page.tsx
      nearby/page.tsx
      account/page.tsx
```

`app/page.tsx` is the landing page (`module/landing`). A signed-in user is sent to their own portal. The app and phones get `AppIntro`, one fixed screen; a desktop window gets `WebLanding`, which has prices. The app never renders prices at any size. The Tailwind variants `site:` and `short:` (globals.css) decide. Prices on the page are sales copy in `module/landing/constant/landing.ts`: change them when `/utility/plans` changes.

`/utility` opens on Overview (`module/platform/overview`): new demo requests, maintenance due, agency counts.

## 4. "Routes Are Dumb, `module/` Is Where Logic Lives"

Copied directly from the reference project as the single most important structural convention: `src/app/**/page.tsx` files are thin wrappers that import and render from `src/module/<feature>/`. `src/components/ui/` is shadcn's generated primitives only; anything else generic and cross-feature also lives in `src/components/`.

```
src/module/
  auth/
    util/loginSchema.ts       Zod schema, shared by all three portals
    component/LoginForm.tsx, UserLoginForm.tsx, DeliveryLoginForm.tsx
  today/                       /admin/dashboard: one queue of everything waiting (was Action Center)
    component/TodayPage.tsx, QueueRow.tsx, ManagerApprovalRow.tsx, NewMenu.tsx, RestockDialog.tsx
  reports/                     /admin/reports: key figures and charts over time
    component/ReportsOverview.tsx, ReportCharts.tsx (recharts), ReportTables.tsx
  customers/
    component/CustomersTable.tsx, CustomerDetail.tsx (Customer 360: KPIs, cylinders at
              home, udhar statement, full order history), LedgerStatementCard.tsx,
              UdharActions.tsx, PriceOverridesForm.tsx
  deliveryAgents/
    component/DeliveryAgentsTable.tsx, DeliveryAgentDetail.tsx
  orders/
    component/OrdersTable.tsx (search/filters/pagination/export), OrderDetail.tsx
              (activity timeline + live tracking + invoice), OrderInvoice.tsx
              (browser-print/Save-as-PDF, never stored server-side), PlaceOrderDialog.tsx,
              AssignAgentDialog.tsx, StatusBadge.tsx
    util/statusStyles.ts       shared order/payment status -> label+color map, reused by
                                every portal's status badges
  warehouses/
    component/WarehousesGrid.tsx, CreateWarehouseDialog.tsx, WarehouseActions.tsx
              (factory in/out, transfer, manual adjustment), MovementsTable.tsx
              (inventory audit trail: filter/paginate/export)
  transactions/
    component/TransactionsTable.tsx   agency-wide ledger view over /ledger/transactions
  deliveryTracking/
    component/LiveTrackingMap.tsx, AgentsMapInner.tsx (react-leaflet, dynamically
              imported with ssr:false)
  settings/
    component/SettingsPage.tsx, AgencyConfigForm.tsx, BrandingSettings.tsx
  users/                       shared by Customers + Delivery Agents (same create-user shape)
    util/createTenantUserSchema.ts
    component/CreateTenantUserDialog.tsx
  shell/
    constant/navigation.ts, userNavigation.ts, deliveryNavigation.ts
    component/AdminShell.tsx, UserShell.tsx, DeliveryShell.tsx (each: sidebar + mobile
              Sheet drawer + active-link highlight), LanguageToggle.tsx, ThemeToggle.tsx,
              NotificationsBell.tsx / UserNotificationsBell.tsx / DeliveryNotificationsBell.tsx
              (thin wrappers over the shared NotificationsBellView), AvailabilityToggle.tsx
              (delivery-only: online/off-duty switch)
  userPortal/                  customer-facing screens
    component/UserDashboard.tsx, OrderCylindersForm.tsx, UserOrdersList.tsx,
              UserOrderDetail.tsx, UdharStatement.tsx, UserAccountForm.tsx
  deliveryPortal/               delivery-agent-facing screens
    component/DeliveryRun.tsx, DeliveryOrderDetail.tsx, DeliverySteps.tsx, TruckPage.tsx,
              DeliveryNearbyOrders.tsx, DeliveryAccountForm.tsx

src/components/                 generic, cross-feature, cross-portal (not entity-specific)
  CylinderQuantityFields.tsx    one numeric input per agency cylinder type — the shared
                                 building block for order-quantity, price-override, and
                                 factory-movement-quantity forms (was copy-pasted per-page
                                 in the old frontend). Supports an `allowNegative` flag for
                                 manual stock adjustments (recounts, breakage).
  PageHeader.tsx, EmptyState.tsx, KpiCard.tsx, SearchInput.tsx, DateRangeFilter.tsx,
  DataTablePagination.tsx, ExportCsvButton.tsx, NotificationsBellView.tsx
                                 the design-system primitives every list/detail page in
                                 every portal is built from — see §10.
```

## 5. API Layer

```
useXyzApi()  ->  useApiQuery / useApiMutation  ->  request()  ->  axiosInstance
                  (each bound to one portal's client — see below)
```

**Per-portal isolation, not a single global client.** `src/utils/api/{tokenStorage,axiosInstance,request}.ts` each export a **factory** (`createTokenStorage(portal)`, `createApiClient(tokenStorage, loginPath)`, `createRequest(client)`) plus three pre-built instances — `admin*`, `user*`, `delivery*`. `hooks/utilities/useApiQuery.ts`/`useApiMutation.ts` similarly export `createApiQueryHook`/`createApiMutationHook` factories, with the top-level `useApiQuery`/`useApiMutation` bound to the **admin** client for zero churn on the (large) existing admin hook set; `hooks/utilities/user/` and `hooks/utilities/delivery/` re-export the same names bound to their own client. **Every new hook file must import from the matching portal's `hooks/utilities/<portal>/useApiQuery` — importing the bare admin-bound version from a `/user` or `/delivery` hook is a bug that silently sends the wrong bearer token.**

- `src/utils/api/tokenStorage.ts` — localStorage-backed access+refresh token store. Each portal gets its own key prefix (`pc_admin_*`, `pc_user_*`, `pc_delivery_*`) so an admin, a customer, and a delivery agent can be logged in simultaneously in the same browser (different tabs) without clobbering each other — this matters for live demos where all three roles interact in one session. The backend returns tokens in the JSON body (not cookies) so the same flow works for this web app, the future WebView-wrapped mobile app, and Swagger — see `backend/backend.md` §4.
- `src/utils/api/axiosInstance.ts` — one axios instance per portal. Request interceptor attaches `Authorization: Bearer <token>` from that portal's token storage. Response interceptor does single-flight refresh-on-401 (concurrent 401s trigger exactly one `/auth/refresh` call) and hard-redirects to that portal's own login page on refresh failure.
- `src/utils/api/request.ts` — wraps axios, de-dupes identical in-flight GETs (keyed per-client so two portals' identical-looking requests never collide), throws a typed `RequestError` (`code`, `statusCode`, `errors[]`) matching the backend's `AllExceptionsFilter` response shape.
- `src/hooks/utilities/useApiQuery.ts` / `useApiMutation.ts` (and their `user/`, `delivery/` siblings) — project-wide TanStack Query defaults (`staleTime: 30s`, `retry: 1`, no refetch-on-focus) plus automatic error-toast on mutations. **Deliberately flatter than the reference project's 4-layer stack** (`useApiQuery → useQueryUtility → react-query`) — we don't yet need its mock-mode/dedup-toast machinery at this scale, so two layers suffice. Revisit if that complexity is actually needed later. `useApiMutation` also takes an optional `body` transform — **required** whenever the mutation's variables carry a field used only to build the URL (e.g. an `id`, or a source-side `warehouseId`), since the backend runs with `forbidNonWhitelisted: true` and a DTO-typed `@Body()` will 400 on any field it doesn't recognize. See `useUpdateUserApi`/`useFactoryMovementApi`/`useTransferStockApi` for the pattern.
- The **backend endpoints themselves are role-agnostic** (`/auth/login`, `/orders`, `/ledger/customers/:id`, etc.) — role-based scoping (a consumer only ever sees their own orders, a delivery agent only their assigned ones) lives entirely in the backend service layer, not in which URL the frontend calls. So a "user-portal" hook and an "admin-portal" hook often call the exact same path — the difference is purely which axios client (and therefore which bearer token) makes the call. See `backend/backend.md` for `OrdersService.listForUser`'s role-branching.
- `src/hooks/api/<domain>/useXyzApi.ts` — one small hook per endpoint (`auth/useLoginApi.ts`, `auth/useMeApi.ts`, `dashboard/useDashboardApi.ts` so far).
- `src/config/apiUrls.ts` — every backend endpoint path declared once, as typed functions. Never inline a URL elsewhere.

## 6. State Management

- Redux Toolkit with modern `createSlice` (not the reference project's manual actionTypes/actions/reducer split — that split is an inconsistency in the reference, not a pattern worth copying).
- `redux/slices/adminUser/`, `redux/slices/userPortalUser/`, `redux/slices/deliveryPortalUser/` — one session slice per portal (`user`, `isAuthChecked`), populated by that portal's own `*AuthWrapper` from `GET /auth/me` called through that portal's own axios client.
- `redux/slices/locale/` — current locale, read by `useTranslation`/`useLocale`. Shared across all three portals (locale is a per-browser UX preference, not a per-portal auth concern).
- Theme (light/dark) is **not** in Redux — `next-themes` already manages it via its own context + `localStorage`, so a slice would be redundant.

## 7. i18n — Hindi + English

Copied directly from the reference project's approach: **no i18n library**, a flat literal-English-key dictionary with a guaranteed fallback.

- `src/constant/locale.ts` — `Locale = "en" | "hi"`, `SUPPORTED_LOCALES`.
- `src/constant/translations/hi.ts` — `HI_TRANSLATIONS: Record<string, string>`, keyed by the literal English source string (not namespaced keys). The `/user` (customer) portal is a hard requirement to be **fully** bilingual — every string in `module/userPortal/`, plus the shared components it renders (`OrderInvoice`, `NotificationsBellView`, order-status/payment-status labels, order-activity event labels, payment-method labels, login-form Zod validation messages) has a translation entry as of Phase 4e. The admin and `/delivery` portals share most of those same strings (status labels, invoice, notifications) so they inherit that coverage for free, but haven't had a dedicated full-coverage pass — grow incrementally as gaps are noticed, same as always.
- `src/hooks/utilities/useTranslation.ts` — `t("English text")` → Hindi if locale is `hi` and a translation exists, else the literal. Supports `{{param}}` interpolation. **No raw/missing-key string can ever render.**
- `src/hooks/utilities/useLocale.ts` — `changeLocale()` writes to `localStorage` (works pre-login) and Redux. Once a "persist locale to my profile" endpoint exists, call it here too (mirrors the reference's localStorage-first, server-confirmed-once-logged-in layering) — not wired yet.
- `src/providers/LocaleProvider.tsx` — hydrates Redux from `localStorage` on mount, keeps `document.documentElement.lang` in sync.
- **Font strategy**: `next/font/google` loads Inter (body), Plus Jakarta Sans (headings) and Noto Sans Devanagari as CSS variables in `app/layout.tsx`; `globals.css` sets `--font-sans` to the combined stack — the browser substitutes per-glyph, so a label can mix English and Hindi text with zero per-locale font-switching logic.

## 8. Theming — Remote, Per-Agency Branding

Matches the reference project's approach directly (this was upgraded in Phase 4 from the earlier `next-themes`-only plan once white-labeling was actually requested): **light/dark *mode* selection is local** (`next-themes`, system-aware, no FOUC), but the actual *color values* for each mode are fetched from the backend and can be branded per agency.

- `src/constant/theme.ts` — `ThemeTokens` interface (18 tokens: background/foreground/card/popover/primary/secondary/muted/accent/destructive/border/input/ring, each with a `-foreground` pair where relevant) and `THEME_TOKEN_CSS_VAR`, mapping each token to the actual CSS custom property name used in `globals.css` (e.g. `primary` → `--primary`). Mirrors `backend/src/common/theme/default-theme.ts` exactly.
- `src/hooks/api/theme/useThemeApi.ts` — `useThemeApi()` (`GET /theme`, only called once authenticated — see below) and `useUpdateThemeApi()` (`PATCH /agency/theme`, admin-only, gated server-side behind the `whiteLabel` plan feature).
- `src/providers/RemoteThemeApplier.tsx` — a side-effect-only component that takes the already-fetched theme data as a **prop** (not a self-fetching hook) and calls `document.documentElement.style.setProperty(cssVar, value)` for every token against the current `next-themes` mode. **Inline styles win over the `:root`/`.dark` rules in `globals.css`** (which stay as the pre-fetch/fallback values, so there's no flash of unstyled content before the fetch resolves), so no CSS changes are needed to apply a remote theme — it's purely "set the values higher up the cascade."
- Mounted inside each portal's own `*AuthWrapper` (`AdminAuthWrapper`, `UserAuthWrapper`, `DeliveryAuthWrapper` — not the global `providers.tsx`) since `GET /theme` requires an authenticated context, and each portal fetches it through its own axios client via its own `use{Admin,User,Delivery}ThemeApi` hook, passing the result into `RemoteThemeApplier`. A login page always renders with the static fallback values baked into `globals.css`.
- `module/settings/component/BrandingSettings.tsx` — the agency admin's UI for this: two native `<input type="color">` fields (light-mode brand color, dark-mode brand color), computing a readable `primaryForeground` automatically via `utils/color.ts`'s `contrastForeground()` (relative-luminance formula) rather than asking the admin to pick a text color too. Deliberately minimal — the backend model supports the full 18-token set for future extensibility, but exposing all of them in the settings UI wouldn't be "easy to use" for the common case (one brand color).
- **Every new page/component should use Tailwind's semantic classes** (`bg-primary`, `text-muted-foreground`, `border`, etc. — never a hardcoded color) so it automatically reflects whatever theme is active, remote or default.

## 9. Auth Flow (identical shape in all three portals)

Using the admin portal as the template — `/user` and `/delivery` are byte-for-byte the same flow against their own token storage/client/slice/routes:

1. `LoginForm` (`module/auth/component/LoginForm.tsx`, or `UserLoginForm.tsx` / `DeliveryLoginForm.tsx`) validates with Zod, calls `useLoginApi()` → `POST /auth/login`. The `/user` and `/delivery` forms additionally check `data.user.role` matches the portal (`consumer` / `delivery_agent`) before saving tokens, so someone can't accidentally end up "logged into" the wrong portal with the wrong role's account.
2. On success: `{portal}TokenStorage.save(accessToken, refreshToken)`, navigate to that portal's home route (`/admin/dashboard`, `/user/dashboard`, `/delivery/orders`).
3. `app/{admin,user,delivery}/(protected)/layout.tsx` wraps its children in that portal's `*AuthWrapper`, which calls `GET /auth/me` through that portal's own axios client (only if a token exists), populates that portal's redux slice on success, fetches `GET /theme` and hands it to `RemoteThemeApplier`, and redirects to that portal's own login on failure or missing token.
4. Each shell's logout button clears that portal's tokens, clears its slice, and navigates back to its own login.
5. A 401 on any authenticated request triggers a single-flight `/auth/refresh` **on that same client**; if that also fails, tokens are cleared and the page hard-navigates to that portal's login (deliberate — clears all in-memory Redux/React Query state, can't use `useRouter` from inside an axios interceptor anyway).

## 10. Feature List (as of Phase 4e)

A running inventory of what's actually built, kept current as later phases land — check here before assuming a page/action doesn't exist yet.

### Admin portal

| Area | Route | What it does |
|---|---|---|
| Auth | `/admin/login` | Login (email/password), Zod-validated, error-toasted on failure |
| Dashboard | `/admin/dashboard` | BI-style view, not stat cards: KPI row (orders, pending, active/completed deliveries, revenue, udhar outstanding, cylinders in stock), a date-range filter (Today/7d/30d/custom), Quick Actions panel, orders+revenue-over-time / orders-by-status / cylinder-demand / payment-method charts (recharts), recent orders, low-stock + udhar alerts, top customers, agent performance — all real aggregated data from `GET /analytics/dashboard` |
| Customers | `/admin/customers` | Search (name/phone/id) + active/inactive filter, paginated, CSV export, create dialog |
| Customer detail | `/admin/customers/[id]` | Key figures, then tabs: Orders, Khata (statement, give udhar, record repayment, limit), Cylinders (adjust with `deliveryPro`), Pricing, Profile, Trends. Call and Disable Login (asks first) in the header |
| Delivery agents | `/admin/delivery-agents` | Search + active/inactive filter, paginated, availability (online/off-duty) column, create dialog |
| Delivery agent detail | `/admin/delivery-agents/[id]` | Cash and truck figures, then tabs: Overview (orders, activity), Performance, Attendance & Targets (`managingPro`), Truck, Profile |
| Orders | `/admin/orders` | Search (customer name/phone/order id — server-side aggregation pipeline), status/payment-status filters, date range, pagination, CSV export; **place an order on behalf of a customer**; **assign a delivery agent** inline for pending orders; **cancel** any non-terminal order; supports `?status=` from Quick Actions deep-links |
| Order detail | `/admin/orders/[id]` | Full order info, payment history, **activity timeline** (append-only event log: created/assigned/picked-up/in-transit/delivered/cancelled/payment-recorded), **live delivery tracking** (agent's last-known location + freshness, polled every 60s, only while pickedup/in-transit), **on-demand invoice** (preview dialog + browser print/Save-as-PDF — never stored on the backend) |
| Stock | `/admin/warehouses` | Tab 1: card grid per warehouse with filled/empty stock table; **create warehouse** (plan-gated), **factory in/out**, **transfer to another warehouse**, **manual adjustment** (signed deltas + required reason) actions per card. Tab 2 (**Movements**): full inventory audit trail — every stock change ever recorded, filterable by type/warehouse, paginated, CSV export |
| Payments | `/admin/transactions` | Agency-wide ledger view (all udhar/repayment/credit-charge/adjustment entries), filterable by type + date range, paginated, CSV export |
| Dispatch | `/admin/dispatch` | `deliveryPro` or `liveTracking`. Board: waiting orders beside one lane per agent (loaded against needed, stops), assign by button or by dragging with a mouse. Owner also gets Live map, Problems and By area. `/admin/tracking` and `/admin/delivery-ops` redirect here |
| Day close | `/admin/day-close` | Owner only. Cash per agent, count notes, reason for a difference, empties back to a warehouse, close the day, earlier days |
| Search | header, Ctrl+K | Orders, customers, agents, pages and new-record forms. Full screen on a phone (`module/search`) |
| Settings → General | `/admin/settings` | Edit agency-wide config: cylinder types (comma-separated), default price per cylinder type, default udhar limit for new customers |
| Settings → Branding | `/admin/settings` | Pick a brand color for light and dark mode (auto-computes readable button text); applies instantly, agency-wide, for every user — see §8 |

**Cross-cutting, present on every authenticated admin page**: Hindi/English toggle, light/dark toggle, a notifications bell (unread count, list, mark-read/mark-all-read), active-nav-item highlighting, a mobile hamburger drawer (shadcn `Sheet`) for the sidebar below `md` breakpoint, and remote per-agency branding (§8).

### Customer (`/user`) portal — fully bilingual (EN/HI)

| Route | What it does |
|---|---|
| `/user/login` | Login; rejects (with a friendly error) any account whose role isn't `consumer` |
| `/user/dashboard` | Pickup requests, the current order with its progress line, "Order Cylinders", udhar balance, cylinders at home, recent orders |
| `/user/order` | Browse configured cylinder types at the customer's own effective price (their override if set, else the agency default), pick quantities with plus/minus, see an estimated total in a pinned bar, place the order. With `deliveryPro`: ready-made delivery windows (`userPortal/util/customerOrders.ts`) or a custom time |
| `/user/orders` | Every order the customer has placed, status-filterable, paginated |
| `/user/orders/[id]` | Order detail: progress line, receipt confirmation, delivery OTP (hidden once delivered), agent name and Call (map only with `liveTracking`), cylinders/amounts, timeline, and an on-demand invoice/receipt |
| `/user/udhar` | Read-only udhar/credit statement — current balance, limit, full transaction history |
| `/user/account` | Edit name/phone/address; a "use my current location" button that saves the customer's delivery destination (feeds `getTracking`'s destination and is what a delivery agent's map would show) |

### Delivery-agent (`/delivery`) portal

| Route | What it does |
|---|---|
| `/delivery/login` | Login; rejects any account whose role isn't `delivery_agent` |
| `/delivery/orders` | Orders assigned to this agent (backend auto-scopes — no client-side filtering needed), a "My Truck" card (own filled/empty inventory), active/all/delivered/completed view; inline **Start Pickup** / **Start Delivery** / **Complete Delivery** actions per row — the last shown for both `in-transit` and `partial-delivery` (see §10a) |
| `/delivery/orders/[id]` | Customer contact + address, order detail, the same status actions, activity timeline, a status note once `delivered`/`completed` (no more agent actions at that point) |
| `/delivery/handover` | End of day: cash to hand over, count notes, send, earlier handovers. Opened from the cash line on My Deliveries and My Truck, or the menu |
| `/delivery/nearby` | Suggested nearby unassigned orders (`GET /delivery/nearby-orders`, haversine-sorted server-side) — informational only; assignment stays an admin action |
| `/delivery/account` | Edit name/phone/address |

**Cross-cutting, present on every `/delivery` page**: an **availability toggle** (online/off-duty, `PATCH /delivery/availability`) and a **location-sharing toggle** (§10a) in the header alongside the notifications bell and language/theme toggles.

**Not yet built** (tracked in `futureImprovement.md`): warehouse edit/deactivate, delivery-agent/customer edit forms beyond price overrides and self-service profile fields, and a dedicated Settings revamp (explicitly deprioritized for the demo — existing Settings stays functional as-is).

## 10a. Phase 4f: Order Verification, Payment Rework, Location Sharing (2026-09-13)

Live-testing feedback on the Phase 4b–4e build surfaced real gaps in the delivery/payment flow and the location-sharing UX. This phase reworked both — see `backend/backend.md` §8–9 for the underlying model; this section is the frontend-facing summary.

- **Order status gained a `completed` state**, distinct from `delivered`. `delivered` now means "fully handed over, awaiting verification" (amber badge); `completed` (green badge) only happens after both verification steps below pass. `module/orders/util/statusStyles.ts` reflects this.
- **Customer confirmation** — `UserOrderDetail.tsx` shows a "Confirm Delivery" card whenever `status === 'delivered' && !customerVerifiedAt`, calling `useUserVerifyOrderApi()` (`PATCH /orders/:id/verify-customer`).
- **Admin verification** — the admin `OrderDetail.tsx` shows a Verification card whenever `status` is `delivered` or `completed`: whether the customer has confirmed (informational, not a gate), the agent's unreconciled cash (`useAgentCashInHandApi`), any `pendingRepaymentAmount` awaiting reconciliation, an inline udhar-over-limit warning (via `useLedgerStatementApi` on the consumer) with a link to their profile, and a "Verify & Complete Order" button (`useVerifyAdminOrderApi`, `PATCH /orders/:id/verify-admin`) that's replaced by a "fully completed" message once done. A `UDHAR_LIMIT_EXCEEDED_BLOCKS_COMPLETION` error surfaces as a toast (the generic `useApiMutation` error path) — no special-case handling needed.
- **`DeliverySteps.tsx`** (delivery portal, replaced `CompleteDeliveryDialog.tsx`; the step is in the URL so the phone's back button goes back one step): defaults the payment-method `Select` to `credit` (matching the backend's own default when a method is omitted); shows each cylinder type's current truck stock as a hint (`CylinderQuantityFields`' new `hintFor` prop) and blocks submission client-side with a toast if the requested delivered quantity exceeds it (the backend's `INSUFFICIENT_TRUCK_INVENTORY` is the real enforcement; this is just a faster, friendlier first check); success toast is now status-aware ("waiting on verification" vs. "partial delivery recorded") instead of a blanket "Delivery completed." Its trigger now appears for both `in-transit` **and** `partial-delivery` orders (`DeliveryOrdersList.tsx` / `DeliveryOrderDetail.tsx`) — previously an agent had no way to finish a partial delivery at all.
- **Location sharing got an explicit on/off control** — `LocationSharingToggle.tsx` in the delivery shell header, backed by `useDeliveryLocationSharing()` (persists the toggle in `localStorage`, drives a single `useShareLocation` geolocation watch). The old approach silently started a passive `watchPosition` whenever an order was in an active-delivery status, with no user gesture and no visible state — browsers can decline that outright, and there was no way to tell it wasn't working. `useShareLocation` also gained an `onError` callback so a denied/unavailable permission now surfaces a toast instead of failing silently.
- **Admin's agent-status views now poll** (`useUsersListApi`/`useUserDetailApi` gained an `options.refetchInterval` passthrough; `DeliveryAgentsTable`/`DeliveryAgentDetail` pass `15_000`) so an agent flipping their own availability shows up without a manual refresh.
- **`DeliveryAgentDetail.tsx`** (admin) gained: an "Unreconciled Cash" KPI, a date-range filter applied to both their assigned-orders list and a new "Recent Activity" feed (`useAgentActivityApi`, `GET /orders/agent/:agentId/activity`), and a "Verify" quick-link per `delivered` order (routes to the order detail page's verification panel rather than duplicating it here).
- **Admin `OrdersTable.tsx`** gained a delivery-agent filter `Select` (including "Unassigned"), wired to the `deliveryAgent` query param the backend already supported but the UI never exposed.
- **Date-range filtering was actually broken** for Orders and Transactions (see backend.md §13) — fixed backend-side; no frontend change needed beyond it now working.

## 11. Known Gaps / Deliberately Deferred

- The `/utility` portal (agency/plan management) is not built — see `futureImprovement.md`.
- No privacy policy, terms or account deletion pages yet, so the landing page does not link them.
- No locale persisted server-side yet (needs a `PATCH /auth/me/locale`-equivalent backend endpoint, not built yet) — locale is `localStorage`-only today, per-browser rather than per-account.
- Hindi translation coverage is complete for the customer portal (a hard requirement) and broad-but-not-exhaustive for admin/delivery — `useTranslation`'s literal-fallback design means an untranslated string just renders in English rather than breaking, so gaps are safe to fill in incrementally (see `constant/translations/hi.ts`'s own note).
- ~~A delivery agent's `getDetailForUser`/`getActivity`/`getTracking` ownership check only restricts the `consumer` role~~ — **FIXED 2026-09-21**: a matching delivery-agent ownership check was added backend-side (`orders.service.ts`), plus a related `listForUser` fix (an agent passing `?deliveryAgent=unassigned` previously saw every order in the agency). See `backend/backend.md` §14 and `superpower/`.
- Live tracking's admin map join (active-agents × active-orders) is done client-side rather than via a dedicated backend aggregate — intentional (reuses existing endpoints, avoids new infra) but means it's an O(agents × orders) scan on the client; fine at demo scale, worth a backend endpoint if agent counts grow large.
- A dedicated lint-fixes/type-fixes pass has been explicitly deferred until the full feature set is functionally complete and running (`npx tsc --noEmit` is clean throughout every phase; ESLint has not had a dedicated pass).
- End-to-end functionality (login through full order lifecycle including a credit/udhar payment) has been verified live against a real database — see `backend/backend.md` §12 for the five real bugs that verification pass caught and fixed (all backend-side; the frontend called the API correctly throughout).
- Pickup is still one atomic dispatch of an order's full quantity, not a repeatable partial pickup — see `backend/backend.md` §14 for the tradeoff and what a real fix would need.
- The Phase 4f verification/payment rework's new strings (verification panel, confirm-delivery, truck-inventory hints, location-sharing toggle) have full Hindi coverage on the customer portal and the shared components it touches; the admin-only verification panel and `DeliveryAgentDetail` additions have Hindi coverage too since they reused the same translation keys, but haven't had an independent full-coverage pass.

## 12. Environment Variables

`NEXT_PUBLIC_API_BASE_URL` — the backend's base URL (see `.env.example`), used by all three portals' axios clients. Defaults to `http://localhost:5000/api` for local dev against the NestJS backend.

`NEXT_PUBLIC_SENTRY_DSN` — optional. With it, `utils/errorReporting/reportError.ts` sends uncaught errors to Sentry. Unset: nothing is sent.

## 13. Legal Pages and Account Deletion
- `/privacy`, `/terms` and `/delete-account` are public. Text lives in `module/legal/content/` (English and Hindi side by side); operator details live in `constant/legal.ts`.
- `module/accountDeletion` holds the delete card for each portal, plus `DeletionNotice` and `DeletePersonCard` for the owner's customer, agent and manager pages.
- `/admin/account` ("My account") is open to managers; it replaced the Account tab in Settings.
- If stored data or its use changes, update the privacy page in both languages.
- **Consent:** each auth wrapper shows `ConsentScreen` instead of the portal until `user.legalConsent.version` equals `LEGAL_VERSION`. Nothing inside the portal mounts before that, so location, attendance and push registration wait too. The short notice per role is in `module/legal/content/consent.ts`; keep it in step with the privacy page.
- **Keyboard in the app:** the Android app runs edge to edge, so its WebView isn't shortened when the keyboard opens. With `html[data-shell="app"]` (set in `providers.tsx`), the `in-app` CSS variant moves a phone dialog to the top once a field is tapped, the page gets bottom room to scroll, and `utils/keyboard.ts` centres the focused field. Use the shared `DialogContent` and a scrolling container for any new input, and nothing more is needed.
- **Signing out:** use `hooks/utilities/useSignOut.ts`. It ends the server session, then clears the tokens, the user and all cached queries.
