# CylinderKhata (repo: PurtiCylinder): root guide

Multi-tenant SaaS for Indian LPG cylinder distribution agencies. It covers inventory and warehouses, delivery-agent dispatch, customer ordering, a udhar (credit) ledger, premium add-ons, and a platform utility portal. **The goal now is a sellable product: a Play Store app, a marketing agency selling it, and the first paying agencies.**

## Session start (keep it cheap)
1. Read `todo.md` (≤40 lines: Now / Next / Blocked).
2. Work inside one area. Its `CLAUDE.md` loads automatically: `backend/`, `frontend/`, `App/`.
3. Open a deep doc only when the task touches that subject (table below).
4. Finish a task like this:
   - update `todo.md`
   - add a ≤30-line entry to `docs/work-logs/YYYY-MM-DD.md` (template: `docs/templates/work-log.md`)
   - log any new question or decision in `register.md`
   - update the module `CONTEXT.md` if one exists

## Where things live
| File | Use |
|---|---|
| `todo.md` | Current work state. Read every session. |
| `ROADMAP.md` | Phased plan to sale-readiness and the order of work. |
| `register.md` | Open questions (Q-), assumptions (A-), decisions (D-), customer asks (C-). |
| `featureGating.md` | Authoritative Plan feature/add-on gate table. Update whenever a gate changes. |
| `manualSetup.md` | External accounts and credentials the user sets up by hand. |
| `backend/backend.md`, `frontend/frontend.md`, `App/app.md` | Deep architecture references. Read the relevant section only. |
| `backend/src/modules/<m>/CONTEXT.md` | Per-module context, created the first time a big module is next touched (template: `docs/templates/module-context.md`). |
| `docs/work-logs/` | Session history (new). `superpower/` is the frozen pre-2026-12 history; code comments still cite it. |
| `docs/archive/`, `futureImprovement.md`, `premiumModules.md` | Historical. Don't read them by default. |

## Stack
- **Backend:** NestJS 10 (pinned; 12.x is ESM-only), MongoDB Atlas + Mongoose 8 behind repositories, JWT, Jest.
- **Frontend:** Next.js 16 App Router, Tailwind v4 + shadcn/ui, TanStack Query v5, Redux Toolkit.
- **App:** a bare React Native Android WebView shell ("CylinderKhata") around the web frontend.
- **Hosting:** backend on Render (Netlify can't run it), frontend on Vercel, DB on Atlas (`purticylinder` = prod, `purticylinder_dev` = dev).

## Non-negotiable rules
- **Tenancy:** `Agency` is the tenant. Any by-id fetch-then-return/mutate calls `assertSameAgency()` (`backend/src/common/utils/tenant.util.ts`).
- **Gating:** never hardcode a plan code. Branch on the resolved `features`/`limits` (`GET /agency/configuration`). The backend re-checks every gated write. Record each gate in `featureGating.md`.
- **Errors:** `{ success, code, message, errors? }`. The backend never localizes; the frontend translates by `code`.
- **PII (DPDP):** user email, phone, address and locations are encrypted at rest. Go through the repository and PII mapper; never query or log them raw. See `backend/CLAUDE.md`.
- **No stored generated files:** CSV, invoices and receipts are generated on demand (Atlas free-tier storage).
- **Secrets:** never in git. `.env.example` holds placeholders only. Keystore, `google-services.json` and FCM JSON stay gitignored.
- **Focused changes:** one feature per branch or commit. Verify (typecheck, tests, build, live) and say plainly what wasn't verified.

## Engineering principles
- Use modular, single-responsibility code. Normalize external data at the boundary. Keep one source of truth per piece of state.
- Reuse before writing new code. Use patterns only when they remove real coupling.
- Validate at boundaries. Handle loading, success, empty and error states. Never swallow errors.
- Make UI mobile-first, because most users are on the Android app.
- **Selling filter:** every task should help close or keep an agency. Order of work: ship-blockers, then demo impact, then real customer asks (C- in `register.md`), then everything else.
