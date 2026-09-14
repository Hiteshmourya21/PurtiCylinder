# PurtiCylinder — Session State

_Last updated: 2026-09-14._ Read `CLAUDE.md` first for orientation, then this file for what's actually in flight. This file is a **roadmap, not a design doc** — detailed architecture/implementation decisions live in `superpower/` (or the module docs), referenced from here rather than duplicated.

## Where things stand

The core product (backend + admin/user/delivery frontend portals + utility portal) is functionally complete per `futureImprovement.md`'s "Progress so far" log. Database independence (identity scheme + repository/unit-of-work abstraction) is DONE — see `backend/backend.md` §16–§17 and the two `superpower/2026-09-14-*` entries; no further action needed there unless a new architectural decision comes up.

Git workflow established: feature branches off `claude`, commit per completed unit, merge to `claude` once verified. `main` gets a batch of features later (not yet decided when).

**Naming note**: the product is being renamed — the mobile app moves from `PurtiCylinder` to **CylinderKhata**; the user's own architecture brief also refers to the backend/web platform as "GasFlow Pro." Which name applies to which layer (app vs. whole platform) hasn't been confirmed — using "CylinderKhata" for the app shell per the explicit rename instruction until told otherwise. No repo-wide rename has been done.

## Active initiatives — status

### 1. Database independence — DONE
See `backend/backend.md` §16 (string IDs) and §17 (repository/unit-of-work pattern), plus `superpower/2026-09-14-1930-string-id-migration.md` and `superpower/2026-09-14-2100-repository-pattern-migration.md`. Nothing pending here.

### 2. App → WebView shell (React Native, "CylinderKhata") — architecture solutioning in progress
Full design doc: `superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md` (or later-dated if superseded — check for the most recent RN-shell/real-time entry). Covers: recommended architecture, auth/session lifecycle (incl. the admin/delivery-agent single-session requirement, which needs new backend support — see the doc), WebView session restoration, the data-staleness problem and why sockets are deferred rather than assumed, RN shell vs. WebView vs. backend responsibility split, UAT/PROD + single/multi-instance deployment, and a phased migration plan.
- **Not yet started**: no code written. This is still the design phase.
- **Next step**: get the user's sign-off on the recommended architecture (or iterate on it) before scaffolding the RN project.

### 3. Mail notification service (not started)
- **Goal**: provider-independent mail-sending abstraction (adapter pattern per `CLAUDE.md` §5), Brevo (free tier, 300/day) as the first/only provider for now.
- **Scope requested**: onboarding email on user creation (admin creates a delivery agent or customer; agency self-registers an admin) — welcome message + description + login credentials + site link. Plus a "change password" option added to Settings for all roles.
- **Open questions for user** (ask before building): auto-generated vs. admin-set temp password; does self-serve agency registration also get a welcome email; where the Brevo API key lives (`backend/.env.example`).
- **Next step**: confirm scope questions, then design the adapter interface mirroring the repository-pattern convention now established for persistence.

### 4. New sellable add-ons/features — user decisions captured, not yet planned/built
- **Scheduled reports**: admin-configured, emailed automatically. Depends on item 3.
- **Warehouse-manager role**: fully granular permission toggles (user's decision), scoped to one warehouse. Open architectural gap: needs warehouse-level scoping on top of the existing agency-level `assertSameAgency` convention — no precedent for this in the codebase yet.
- **Next step**: design the permission model + warehouse-scoping convention before writing any code.

## Next Claude session should
If continuing item 2: pick up the architecture doc referenced above — either get the user's decision on the recommended approach, or continue iterating on open questions in it. Otherwise, check with the user which of items 2–4 to prioritize.
