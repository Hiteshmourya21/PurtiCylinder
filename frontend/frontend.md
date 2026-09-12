# PurtiCylinder Frontend — Architecture & Features

_Rewritten 2026-09-12 as part of the SaaS revamp (Phase 3: foundation, Phase 4: admin portal + remote theming). This replaced the original Create React App admin-only frontend in place — see git history before this date for the old implementation. Kept up to date as later phases land — see the "Progress so far" note in `futureImprovement.md` for the current phase._

## 1. Tech Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router), TypeScript, Turbopack |
| UI | Tailwind CSS v4, shadcn/ui (Radix UI primitives, "Nova" preset) |
| Icons | lucide-react |
| Server state | TanStack Query v5 |
| Client/session state | Redux Toolkit — one slice per portal's session |
| Forms | React Hook Form + Zod |
| HTTP | axios |
| Toasts | sonner |
| Theme | next-themes (light/dark, class-based) |

## 2. Why This Was Rewritten

The original CRA admin frontend had two duplicate axios clients, no shared UI primitives, an implicit/fragile auth-state mechanism (a React Query cache key populated by render-order coincidence), and a whole unrelated leftover "MallMart" scaffold still sitting in the tree. See git history and `futureImprovement.md` for the full audit. This rewrite also lays the groundwork for the planned admin/user/delivery/utility multi-portal architecture.

## 3. Portal Architecture

**One URL prefix per portal, each fully isolated**: its own auth wrapper, its own Redux slice, its own token storage keys. Today only the `/admin` portal exists (Phase 3 = foundation); `/user`, `/delivery`, `/utility` follow the identical pattern in later phases — copy `AdminAuthWrapper.tsx` → `UserAuthWrapper.tsx`, `adminUserSlice.ts` → `userPortalSlice.ts`, `tokenStorage.ts`'s key prefixes, and a new `(protected)/layout.tsx` under that portal's route.

**Deliberate simplification vs. the reference project**: the reference project gates portal isolation via a manual `pathname.startsWith(...)` branch inside one global `providers.tsx`, because their setup needed the whole provider tree to conditionally mount. We use Next.js App Router's native nested layouts instead (`app/admin/(protected)/layout.tsx` wraps only admin's protected routes in `AdminAuthWrapper`) — the reference's manual-branch pattern was a workaround for a constraint we don't have, not a deliberate architectural win worth copying.

```
src/app/
  layout.tsx              RootLayout: fonts (Poppins + Noto Sans Devanagari), <Providers>
  providers.tsx            composition root: Redux, TanStack Query, ThemeProvider, LocaleProvider
  page.tsx                 "/" — redirects to /admin/login or /admin/dashboard (thin, see below)
  admin/
    login/page.tsx
    (protected)/
      layout.tsx            AdminAuthWrapper (+ RemoteThemeApplier) + AdminShell
      dashboard/page.tsx
      customers/page.tsx, customers/[id]/page.tsx
      delivery-agents/page.tsx, delivery-agents/[id]/page.tsx
      orders/page.tsx
      warehouses/page.tsx
      settings/page.tsx
```

`app/page.tsx` is a placeholder redirect, not a real landing page — once a public marketing page exists (see `futureImprovement.md`) it replaces this.

## 4. "Routes Are Dumb, `module/` Is Where Logic Lives"

Copied directly from the reference project as the single most important structural convention: `src/app/**/page.tsx` files are thin wrappers that import and render from `src/module/<feature>/`. `src/components/ui/` is shadcn's generated primitives only; anything else generic and cross-feature also lives in `src/components/`.

```
src/module/
  auth/
    util/loginSchema.ts       Zod schema
    component/LoginForm.tsx
  dashboard/
    component/DashboardOverview.tsx
  customers/
    component/CustomersTable.tsx, CustomerDetail.tsx, LedgerStatementCard.tsx,
              UdharActions.tsx, PriceOverridesForm.tsx
  deliveryAgents/
    component/DeliveryAgentsTable.tsx, DeliveryAgentDetail.tsx
  orders/
    component/OrdersTable.tsx, PlaceOrderDialog.tsx, AssignAgentDialog.tsx, StatusBadge.tsx
    util/statusStyles.ts       shared order/payment status -> label+color map
  warehouses/
    component/WarehousesGrid.tsx, CreateWarehouseDialog.tsx, WarehouseActions.tsx
  settings/
    component/SettingsPage.tsx, AgencyConfigForm.tsx, BrandingSettings.tsx
  users/                       shared by Customers + Delivery Agents (same create-user shape)
    util/createTenantUserSchema.ts
    component/CreateTenantUserDialog.tsx
  shell/
    constant/navigation.ts    ADMIN_NAV_ITEMS (real routes as of Phase 4)
    component/AdminShell.tsx (sidebar + mobile Sheet drawer + active-link highlight),
              LanguageToggle.tsx, ThemeToggle.tsx

src/components/                 generic, cross-feature only (not portal- or entity-specific)
  CylinderQuantityFields.tsx    one numeric input per agency cylinder type — the shared
                                 building block for order-quantity, price-override, and
                                 factory-movement-quantity forms (was copy-pasted per-page
                                 in the old frontend)
```

## 5. API Layer

```
useXyzApi()  ->  useApiQuery / useApiMutation  ->  request()  ->  axiosInstance
```

- `src/utils/api/axiosInstance.ts` — the admin portal's axios instance. Request interceptor attaches `Authorization: Bearer <token>` from `tokenStorage`. Response interceptor does single-flight refresh-on-401 (concurrent 401s trigger exactly one `/auth/refresh` call) and hard-redirects to `/admin/login` on refresh failure.
- `src/utils/api/tokenStorage.ts` — localStorage-backed access+refresh token store, keyed `pc_admin_*`. The backend returns tokens in the JSON body (not cookies) so the same flow works for this web app, the future WebView-wrapped mobile app, and Swagger — see `backend/backend.md` §4.
- `src/utils/api/request.ts` — wraps axios, de-dupes identical in-flight GETs, throws a typed `RequestError` (`code`, `statusCode`, `errors[]`) matching the backend's `AllExceptionsFilter` response shape.
- `src/hooks/utilities/useApiQuery.ts` / `useApiMutation.ts` — project-wide TanStack Query defaults (`staleTime: 30s`, `retry: 1`, no refetch-on-focus) plus automatic error-toast on mutations. **Deliberately flatter than the reference project's 4-layer stack** (`useApiQuery → useQueryUtility → react-query`) — we don't yet need its mock-mode/dedup-toast machinery at this scale, so two layers suffice. Revisit if that complexity is actually needed later. `useApiMutation` also takes an optional `body` transform — **required** whenever the mutation's variables carry a field used only to build the URL (e.g. an `id`, or a source-side `warehouseId`), since the backend runs with `forbidNonWhitelisted: true` and a DTO-typed `@Body()` will 400 on any field it doesn't recognize. See `useUpdateUserApi`/`useFactoryMovementApi`/`useTransferStockApi` for the pattern.
- `src/hooks/api/<domain>/useXyzApi.ts` — one small hook per endpoint (`auth/useLoginApi.ts`, `auth/useMeApi.ts`, `dashboard/useDashboardApi.ts` so far).
- `src/config/apiUrls.ts` — every backend endpoint path declared once, as typed functions. Never inline a URL elsewhere.

## 6. State Management

- Redux Toolkit with modern `createSlice` (not the reference project's manual actionTypes/actions/reducer split — that split is an inconsistency in the reference, not a pattern worth copying).
- `redux/slices/adminUser/` — the admin portal's session (`user`, `isAuthChecked`).
- `redux/slices/locale/` — current locale, read by `useTranslation`/`useLocale`.
- Theme (light/dark) is **not** in Redux — `next-themes` already manages it via its own context + `localStorage`, so a slice would be redundant.

## 7. i18n — Hindi + English

Copied directly from the reference project's approach: **no i18n library**, a flat literal-English-key dictionary with a guaranteed fallback.

- `src/constant/locale.ts` — `Locale = "en" | "hi"`, `SUPPORTED_LOCALES`.
- `src/constant/translations/hi.ts` — `HI_TRANSLATIONS: Record<string, string>`, keyed by the literal English source string (not namespaced keys). Grows incrementally as screens are built.
- `src/hooks/utilities/useTranslation.ts` — `t("English text")` → Hindi if locale is `hi` and a translation exists, else the literal. Supports `{{param}}` interpolation. **No raw/missing-key string can ever render.**
- `src/hooks/utilities/useLocale.ts` — `changeLocale()` writes to `localStorage` (works pre-login) and Redux. Once a "persist locale to my profile" endpoint exists, call it here too (mirrors the reference's localStorage-first, server-confirmed-once-logged-in layering) — not wired yet.
- `src/providers/LocaleProvider.tsx` — hydrates Redux from `localStorage` on mount, keeps `document.documentElement.lang` in sync.
- **Font strategy**: `next/font/google` loads both Poppins (Latin) and Noto Sans Devanagari as CSS variables in `app/layout.tsx`; `globals.css` sets `--font-sans` to the combined stack — the browser substitutes per-glyph, so a label can mix English and Hindi text with zero per-locale font-switching logic.

## 8. Theming — Remote, Per-Agency Branding

Matches the reference project's approach directly (this was upgraded in Phase 4 from the earlier `next-themes`-only plan once white-labeling was actually requested): **light/dark *mode* selection is local** (`next-themes`, system-aware, no FOUC), but the actual *color values* for each mode are fetched from the backend and can be branded per agency.

- `src/constant/theme.ts` — `ThemeTokens` interface (18 tokens: background/foreground/card/popover/primary/secondary/muted/accent/destructive/border/input/ring, each with a `-foreground` pair where relevant) and `THEME_TOKEN_CSS_VAR`, mapping each token to the actual CSS custom property name used in `globals.css` (e.g. `primary` → `--primary`). Mirrors `backend/src/common/theme/default-theme.ts` exactly.
- `src/hooks/api/theme/useThemeApi.ts` — `useThemeApi()` (`GET /theme`, only called once authenticated — see below) and `useUpdateThemeApi()` (`PATCH /agency/theme`, admin-only, gated server-side behind the `whiteLabel` plan feature).
- `src/providers/RemoteThemeApplier.tsx` — a side-effect-only component that reads the resolved theme + the current `next-themes` mode, then calls `document.documentElement.style.setProperty(cssVar, value)` for every token. **Inline styles win over the `:root`/`.dark` rules in `globals.css`** (which stay as the pre-fetch/fallback values, so there's no flash of unstyled content before the fetch resolves), so no CSS changes are needed to apply a remote theme — it's purely "set the values higher up the cascade."
- Mounted inside `AdminAuthWrapper` (not the global `providers.tsx`) since `GET /theme` requires an authenticated agency context — the login page always renders with the static fallback values baked into `globals.css`.
- `module/settings/component/BrandingSettings.tsx` — the agency admin's UI for this: two native `<input type="color">` fields (light-mode brand color, dark-mode brand color), computing a readable `primaryForeground` automatically via `utils/color.ts`'s `contrastForeground()` (relative-luminance formula) rather than asking the admin to pick a text color too. Deliberately minimal — the backend model supports the full 18-token set for future extensibility, but exposing all of them in the settings UI wouldn't be "easy to use" for the common case (one brand color).
- **Every new page/component should use Tailwind's semantic classes** (`bg-primary`, `text-muted-foreground`, `border`, etc. — never a hardcoded color) so it automatically reflects whatever theme is active, remote or default.

## 9. Auth Flow (Admin Portal)

1. `LoginForm` (`module/auth/component/LoginForm.tsx`) validates with Zod, calls `useLoginApi()` → `POST /auth/login`.
2. On success: `adminTokenStorage.save(accessToken, refreshToken)`, navigate to `/admin/dashboard`.
3. `app/admin/(protected)/layout.tsx` wraps its children in `AdminAuthWrapper`, which calls `GET /auth/me` (only if a token exists), populates the `adminUser` slice on success, and redirects to `/admin/login` on failure or missing token.
4. `AdminShell`'s logout button clears tokens, clears the slice, and navigates back to login.
5. A 401 on any authenticated request triggers a single-flight `/auth/refresh`; if that also fails, tokens are cleared and the page hard-navigates to `/admin/login` (deliberate — clears all in-memory Redux/React Query state, can't use `useRouter` from inside an axios interceptor anyway).

## 10. Feature List (Admin Portal, as of Phase 4)

A running inventory of what's actually built, kept current as later phases land — check here before assuming a page/action doesn't exist yet.

| Area | Route | What it does |
|---|---|---|
| Auth | `/admin/login` | Login (email/password), Zod-validated, error-toasted on failure |
| Dashboard | `/admin/dashboard` | Live stat cards: total/pending/delivered orders, total collected, udhar outstanding, customer/agent/warehouse counts |
| Customers | `/admin/customers` | List (name, phone, udhar balance, active/inactive), create dialog |
| Customer detail | `/admin/customers/[id]` | Profile, home cylinder inventory, **udhar statement** (running balance + full entry history), **give udhar** / **record repayment** dialogs, per-customer **cylinder price overrides** |
| Delivery agents | `/admin/delivery-agents` | List (name, phone, truck inventory summary, active/inactive), create dialog |
| Delivery agent detail | `/admin/delivery-agents/[id]` | Profile, truck (filled/empty) inventory, table of orders currently assigned to them |
| Orders | `/admin/orders` | List with customer/agent names resolved, cylinder quantities, status + payment-status badges, amount, placed date; **place an order on behalf of a customer** (admin picks customer + quantities); **assign a delivery agent** inline for pending orders; **cancel** any non-terminal order |
| Warehouses | `/admin/warehouses` | Card grid, one per warehouse, with a filled/empty stock table per cylinder type; **create warehouse** (plan-gated: hidden once at the plan's `maxWarehouses` limit unless `multiWarehouse` is enabled); **receive filled from factory** / **send empties to factory** / **transfer stock to another warehouse** actions per card |
| Settings → General | `/admin/settings` | Edit agency-wide config: cylinder types (comma-separated), default price per cylinder type, default udhar limit for new customers |
| Settings → Branding | `/admin/settings` | Pick a brand color for light and dark mode (auto-computes readable button text); applies instantly, agency-wide, for every user — see §8 |

**Cross-cutting, present on every authenticated page**: Hindi/English toggle, light/dark toggle, active-nav-item highlighting, a mobile hamburger drawer (shadcn `Sheet`) for the sidebar below `md` breakpoint, and remote per-agency branding (§8).

**Not yet built** (tracked in `futureImprovement.md`): a real public landing page (root `/` is a placeholder auth-check redirect), per-order detail/payment-history view (payment history exists in the data model and API response but has no dedicated UI yet — only the aggregate amount shows in the Orders list), warehouse edit/deactivate, delivery-agent/customer edit forms beyond price overrides, CSV/PDF export, and of course the `/user`, `/delivery`, `/utility` portals themselves (Phases 5/6).

## 11. Known Gaps / Deliberately Deferred

- Only the admin portal exists. `/user`, `/delivery`, `/utility` are Phase 5/6 work — see `futureImprovement.md`.
- `app/page.tsx` is a placeholder redirect, not a real public landing page.
- No locale persisted server-side yet (needs a `PATCH /auth/me/locale`-equivalent backend endpoint, not built yet).
- Hindi translation coverage is broad but not exhaustive — `useTranslation`'s literal-fallback design means an untranslated string just renders in English rather than breaking, so gaps are safe to fill in incrementally (see `constant/translations/hi.ts`'s own note).
- End-to-end functionality (login through full order lifecycle including a credit/udhar payment) has been verified live against a real database — see `backend/backend.md` §12 for the five real bugs that verification pass caught and fixed (all backend-side; the frontend called the API correctly throughout).

## 12. Environment Variables

`NEXT_PUBLIC_API_BASE_URL` — the backend's base URL (see `.env.example`). Defaults to `http://localhost:5000/api` for local dev against the NestJS backend.
