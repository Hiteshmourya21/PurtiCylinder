# PurtiCylinder — Root Project Guide

Read this first. It is the entry point; it does not repeat what's already documented in detail elsewhere — it tells you where to look and states the cross-cutting rules that apply everywhere.

## 1. What this project is

A multi-tenant SaaS for LPG cylinder distribution agencies: inventory/warehouse management, delivery-agent dispatch, customer ordering, udhar (credit/debt) ledger, and a platform-operator utility portal for managing agencies/plans/add-ons. Originally a single-agency Express+CRA+Expo stack; being rebuilt (started 2026-09-12) into a proper multi-tenant SaaS.

## 2. Where the real documentation lives

**Read the relevant one(s) before touching that part of the codebase — they are detailed and kept current.**

| Doc | Covers |
|---|---|
| `backend/backend.md` | NestJS backend: tech stack, folder structure, auth model, multi-tenancy, plans/feature-flags, warehouses, udhar/ledger, order lifecycle, error shape, theming, **hard-won Mongoose gotchas (§12 — read before touching any schema)**, known gaps |
| `frontend/frontend.md` | Next.js frontend: tech stack, portal architecture (`/admin` `/user` `/delivery` `/utility`), the `module/`-owns-logic convention, API layer, state management, i18n, theming, auth flow, full feature-by-page inventory, known gaps |
| `App/app.md` | Current Expo RN app (delivery agent + consumer screens) — documents the *current* state as a migration source, not a target architecture. Everything in it is slated to move into the web frontend, then `App/` becomes a thin WebView shell (see `futureImprovement.md` §5) |
| `featureGating.md` | Living reference: every Plan feature / Add-on, what it should hide/restrict, whether it's actually enforced frontend-only or backend-too. Update this file whenever gating changes |
| `futureImprovement.md` | Full roadmap/backlog with a "Progress so far" log at the top — check this before assuming something is or isn't built yet |
| `premiumModules.md` | Architecture/product plan for the five premium modules (Delivery/Communication/Intelligence/Managing/Engagement Pro) — current-state inventory, missing infrastructure, feature matrix with priorities, data model plan, backend/frontend/mobile architecture, monetization, phased roadmap. Living reference — update as each module ships |
| `manualSetup.md` | Checklist of external accounts/credentials the user must set up manually (WhatsApp Business Platform, Firebase push verification, etc.) — companion to `premiumModules.md` |
| `todo.md` (root) | **Current work state** — what's in progress right now, blockers, next step. Read every session. |
| `superpower/` (root) | Timestamped session history for major milestones — architectural decisions, problems hit and how they were solved. Check the most recent relevant entry before starting related work. |

A new session must read `todo.md`, then whichever module doc(s) the task touches, before writing code. Documentation describes intent; the actual source/tests/runtime behavior is the final authority when they disagree — verify, don't assume.

## 3. Tech stack at a glance

- **Backend**: NestJS 10 (pinned — 12.x is ESM-only, would break the CommonJS/Jest toolchain), MongoDB Atlas + Mongoose 8, JWT access+refresh, class-validator DTOs, Swagger, Jest.
- **Frontend**: Next.js 16 (App Router, Turbopack), Tailwind v4 + shadcn/ui, TanStack Query v5, Redux Toolkit (one slice per portal), React Hook Form + Zod, axios (one instance per portal).
- **Mobile**: Expo SDK 52 / RN 0.76.9, JS (no TS) — being phased out in favor of a WebView shell around the web frontend.

## 4. Architectural conventions (non-negotiable unless a doc above says otherwise)

- **Multi-tenancy**: `Agency` is the tenant boundary. Every tenant-scoped service method that fetches-then-mutates/returns a document by id must call `assertSameAgency()` (`backend/src/common/utils/tenant.util.ts`). Grep for it when adding a new tenant-scoped resource.
- **Plans/feature-flags**: never hardcode a plan-code check. Resolve `GET /agency/configuration` and branch on the resolved `features`/`limits` object. Backend re-checks the gated feature/limit on every write it protects — a frontend hide is UX only, not security. Record every new gate in `featureGating.md`.
- **"Routes are dumb, `module/` is where logic lives"** (frontend): `src/app/**/page.tsx` are thin wrappers around `src/module/<feature>/`. Don't put real logic in a page file.
- **Per-portal isolation** (frontend): `/admin`, `/user`, `/delivery`, `/utility` each get their own auth wrapper, Redux slice, token-storage key prefix, and axios instance. A new hook file must import the matching portal's `useApiQuery`/`useApiMutation` — importing the bare admin-bound version from a `/user` or `/delivery` hook silently sends the wrong bearer token.
- **Error shape**: every backend error is `{ success, code, message, errors? }`. Backend never localizes — it emits a stable `code` + English `message`; frontend i18n translates by `code`, falling back to `message`.
- **i18n**: literal-English-key dictionary (`t("English text")`), guaranteed fallback to the literal — no missing-key risk. `/user` portal must stay fully bilingual (EN/HI); admin/delivery grow coverage incrementally.
- **Mongoose landmines** (read `backend/backend.md` §12 in full before writing a new schema): use `SchemaTypes.ObjectId`, not `Types.ObjectId`, in `@Prop({ type })`; cylinder-type keys contain `.` (e.g. `"14.2"`) so quantity maps are `type: Object`, never Mongoose `Map`, and mutating them in place needs `markModified()`; nested schema classes need their own `@Schema()` to apply defaults; any service method that might run inside another transaction needs an optional `ClientSession` param, never opens its own competing transaction.
- **CSV exports** are generated on-demand, never stored server-side (storage-efficiency constraint on MongoDB Atlas free tier). Same constraint applies to invoices/receipts.

## 5. Engineering principles (apply throughout, not just to new features)

- Modular code, single responsibility. Separate UI, state, business logic, data transformation, API/persistence, external integrations.
- Normalize external data at the boundary (API/DB/third-party) into an application model before it reaches business logic/UI — don't let provider shapes leak inward.
- One source of truth per piece of state; know who owns it before adding or duplicating it.
- Prefer a repository/abstraction boundary between business logic and the concrete database — see §6 below, this is about to become a live initiative, not just a principle.
- Reuse existing components/hooks/services/utilities before writing new ones; don't force unrelated functionality into an existing abstraction just to avoid a new module.
- Use design patterns only when they remove real coupling/complexity — simplest solution that stays maintainable wins over pattern-for-its-own-sake.
- Validate at system boundaries; don't propagate malformed external data inward.
- Every external operation considers loading/success/empty/error states; never swallow an error silently.
- All frontend work is mobile-friendly by default (responsive, touch-friendly, keyboard-aware) unless told otherwise.
- Never commit secrets. Never weaken auth/validation for developer convenience.
- Focused changes: don't bundle a feature with an unrelated refactor or cleanup pass.
- Verify after meaningful changes (typecheck/lint/tests/build/manual) and say explicitly when verification wasn't possible — never claim success unverified.

## 6. Active initiatives (as of 2026-09-14)

See `todo.md` for live status.

1. **Database independence — DONE.** Identity scheme + repository/unit-of-work abstraction; every service goes through a repository interface instead of injecting Mongoose directly. See `backend/backend.md` §16–§17.
2. **App → WebView shell — DONE.** The RN app is renamed **CylinderKhata** (from PurtiCylinder); the platform overall may be called "GasFlow Pro" (naming scope not yet confirmed — doesn't block anything currently active). Built and merged: thin Android WebView shell (`App/app.md`) plus backend single-session enforcement (admin: independent web+app slots; delivery agent: one slot total). See `superpower/2026-09-14-2330-rn-shell-and-session-enforcement.md`. Deploy tooling for Firebase App Distribution / Play Store: `App/deploy.md` + `App/scripts/`.
3. **Real-time/sockets — DONE**, merged to `claude`. Thin-event Socket.IO layer per `superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md`, hooked into the existing `NotificationsService.create()` choke point — see `superpower/2026-09-14-2345-realtime-sockets.md`.
4. **Mail + change password, push notifications — DONE**, built on `feature/mail-and-push` (not yet merged to `claude`, awaiting user verification). Mail is a configurable adapter (`backend/src/common/mail/`, Brevo + console fallback) with onboarding email + role-specific login links; push reuses the same `NotificationsService.create()` choke point as sockets, covering every notification type. See `superpower/2026-09-15-0100-mail-and-change-password.md` and `superpower/2026-09-15-0200-push-notifications.md` — push's real FCM send is unverified (no live Firebase credentials/device available), documented as a manual setup step in `App/app.md` §8.
5. **Per the user, items 1–4 together are "core module and setup."** Once `feature/mail-and-push` is merged, expect a full feature list + future vision from the user and a pivot to monetization features. **New sellable features/add-ons** (currently only `liveTracking` exists as a paid add-on; scheduled email reports; a warehouse-manager role with granular permissions) is the only such item captured so far — see `todo.md`, likely to be superseded/expanded once the user shares their list.
