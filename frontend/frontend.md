# PurtiCylinder Frontend — Architecture

_Rewritten 2026-09-12 as part of the SaaS revamp (Phase 3: foundation). This replaced the original Create React App admin-only frontend in place — see git history before this date for the old implementation._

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
      layout.tsx            AdminAuthWrapper + AdminShell
      dashboard/page.tsx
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
  shell/
    constant/navigation.ts    ADMIN_NAV_ITEMS
    component/AdminShell.tsx, LanguageToggle.tsx, ThemeToggle.tsx
```

## 5. API Layer

```
useXyzApi()  ->  useApiQuery / useApiMutation  ->  request()  ->  axiosInstance
```

- `src/utils/api/axiosInstance.ts` — the admin portal's axios instance. Request interceptor attaches `Authorization: Bearer <token>` from `tokenStorage`. Response interceptor does single-flight refresh-on-401 (concurrent 401s trigger exactly one `/auth/refresh` call) and hard-redirects to `/admin/login` on refresh failure.
- `src/utils/api/tokenStorage.ts` — localStorage-backed access+refresh token store, keyed `pc_admin_*`. The backend returns tokens in the JSON body (not cookies) so the same flow works for this web app, the future WebView-wrapped mobile app, and Swagger — see `backend/backend.md` §4.
- `src/utils/api/request.ts` — wraps axios, de-dupes identical in-flight GETs, throws a typed `RequestError` (`code`, `statusCode`, `errors[]`) matching the backend's `AllExceptionsFilter` response shape.
- `src/hooks/utilities/useApiQuery.ts` / `useApiMutation.ts` — project-wide TanStack Query defaults (`staleTime: 30s`, `retry: 1`, no refetch-on-focus) plus automatic error-toast on mutations. **Deliberately flatter than the reference project's 4-layer stack** (`useApiQuery → useQueryUtility → react-query`) — we don't yet need its mock-mode/dedup-toast machinery at this scale, so two layers suffice. Revisit if that complexity is actually needed later.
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

## 8. Theming

`next-themes` (class-based, system-aware, no FOUC) rather than the reference project's remotely-configurable-from-the-backend theme system — that's real complexity worth adding once per-agency white-label branding (see `futureImprovement.md`) is actually needed, not before.

## 9. Auth Flow (Admin Portal)

1. `LoginForm` (`module/auth/component/LoginForm.tsx`) validates with Zod, calls `useLoginApi()` → `POST /auth/login`.
2. On success: `adminTokenStorage.save(accessToken, refreshToken)`, navigate to `/admin/dashboard`.
3. `app/admin/(protected)/layout.tsx` wraps its children in `AdminAuthWrapper`, which calls `GET /auth/me` (only if a token exists), populates the `adminUser` slice on success, and redirects to `/admin/login` on failure or missing token.
4. `AdminShell`'s logout button clears tokens, clears the slice, and navigates back to login.
5. A 401 on any authenticated request triggers a single-flight `/auth/refresh`; if that also fails, tokens are cleared and the page hard-navigates to `/admin/login` (deliberate — clears all in-memory Redux/React Query state, can't use `useRouter` from inside an axios interceptor anyway).

## 10. Known Gaps / Deliberately Deferred

- Only the admin portal exists. `/user`, `/delivery`, `/utility` are Phase 4/5/6 work — see `futureImprovement.md`.
- `app/page.tsx` is a placeholder redirect, not a real public landing page.
- Admin nav items (`Customers`, `Orders`, `Delivery Agents`, `Warehouses`) all currently point at `/admin/dashboard` as a placeholder — real routes land in Phase 4 alongside the actual pages.
- No locale persisted server-side yet (needs a `PATCH /auth/me/locale`-equivalent backend endpoint, not built yet).
- Dev-only local DB connectivity note: end-to-end login was verified structurally (build/lint/typecheck, server-rendered HTML correctness) but not against a live database in the sandbox this was built in — MongoDB Atlas SRV DNS lookups aren't resolvable from that environment. Verify the full login → dashboard round-trip locally where DB connectivity works.

## 11. Environment Variables

`NEXT_PUBLIC_API_BASE_URL` — the backend's base URL (see `.env.example`). Defaults to `http://localhost:5000/api` for local dev against the NestJS backend.
