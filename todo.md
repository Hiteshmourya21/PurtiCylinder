# PurtiCylinder — Session State

_Last updated: 2026-09-14._ Read `CLAUDE.md` first for orientation, then this file for what's actually in flight. This file is a **roadmap, not a design doc** — detailed architecture/implementation decisions live in `superpower/` (or the module docs), referenced from here rather than duplicated.

## Where things stand

The core product (backend + admin/user/delivery frontend portals + utility portal) is functionally complete per `futureImprovement.md`'s "Progress so far" log. Database independence (identity scheme + repository/unit-of-work abstraction) is DONE — see `backend/backend.md` §16–§17 and the two `superpower/2026-09-14-*` entries. The Android WebView shell (Phases 1+2) and single-session backend enforcement are also DONE and merged to `claude` — see `superpower/2026-09-14-2330-rn-shell-and-session-enforcement.md`. User is doing device build/verification themselves (`App/deploy.md` covers UAT/prod build + Firebase/Play Store deploy once that's confirmed working).

Git workflow established: feature branches off `claude`, commit per completed unit, merge to `claude` once verified. `main` gets a batch of features later (not yet decided when).

**Naming note**: the product is being renamed — the mobile app moves from `PurtiCylinder` to **CylinderKhata**; the user's own architecture brief also refers to the backend/web platform as "GasFlow Pro." Which name applies to which layer (app vs. whole platform) hasn't been confirmed — using "CylinderKhata" for the app shell per the explicit rename instruction until told otherwise. No repo-wide rename has been done.

## Active initiatives — status

### 1. Database independence — DONE
See `backend/backend.md` §16 (string IDs) and §17 (repository/unit-of-work pattern), plus `superpower/2026-09-14-1930-string-id-migration.md` and `superpower/2026-09-14-2100-repository-pattern-migration.md`. Nothing pending here.

### 2. App → WebView shell (React Native, "CylinderKhata") — DONE
Built and merged to `claude`: Phase 1 (stability — bare RN CLI, New Architecture, API 36, UAT/prod build flavors) and Phase 2 (auth/session native↔web bridge), plus backend single-session enforcement (admin: independent web+app slots; delivery agent: one slot total). See `App/app.md` for the shell architecture and `superpower/2026-09-14-2330-rn-shell-and-session-enforcement.md` for what was built/verified. `App/deploy.md` + `App/scripts/` cover UAT/prod builds and Firebase App Distribution / Play Store deploy. User is doing on-device build/verification themselves. Real-time/sockets were deliberately deferred out of this phase — see `superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md`, now item 3 below.

### 3. Real-time / sockets — DONE
Built on `feature/realtime-sockets`, not yet merged to `claude` (awaiting user verification). A NestJS `RealtimeGateway` (`backend/src/modules/realtime/`) hooks into `NotificationsService.create()` — the single existing choke point every notification-triggering call site already funnels through — and emits a thin `{type, notificationId, relatedOrder, relatedCustomer}` event to a JWT-authenticated per-user Socket.IO room. Frontend: `useRealtimeInvalidation` hook wired into the admin/user/delivery `AuthWrapper`s, invalidating the same React Query keys (`["notifications"]`, `["orders"]`) the existing mutations already use. See `superpower/2026-09-14-2345-realtime-sockets.md` for what was built and the live end-to-end verification performed. No Redis — single backend instance, per the architecture doc.

### 4. Mail notification service (not started)
- **Goal**: provider-independent mail-sending abstraction (adapter pattern per `CLAUDE.md` §5), Brevo (free tier, 300/day) as the first/only provider for now.
- **Scope requested**: onboarding email on user creation (admin creates a delivery agent or customer; agency self-registers an admin) — welcome message + description + login credentials + site link. Plus a "change password" option added to Settings for all roles.
- **Open questions for user** (ask before building): auto-generated vs. admin-set temp password; does self-serve agency registration also get a welcome email; where the Brevo API key lives (`backend/.env.example`).
- **Next step**: confirm scope questions, then design the adapter interface mirroring the repository-pattern convention now established for persistence.

### 5. Push notifications (not started)
- **Goal**: FCM-based push, sent to the RN shell (native `NativeBridgeMessage`-style plumbing already exists as a base — see `App/app.md` §5). Depends on the shell (done) and likely benefits from the real-time work's server-side event plumbing (item 3) existing first, though not strictly blocking.
- **Not yet designed**: no architecture doc written for this yet — needs its own solutioning pass (topics/tokens per user vs. per device, UAT/prod FCM project separation, what triggers a push vs. an in-app socket event) before implementation.

### 6. New sellable add-ons/features — user decisions captured, not yet planned/built
- **Scheduled reports**: admin-configured, emailed automatically. Depends on item 4.
- **Warehouse-manager role**: fully granular permission toggles (user's decision), scoped to one warehouse. Open architectural gap: needs warehouse-level scoping on top of the existing agency-level `assertSameAgency` convention — no precedent for this in the codebase yet.
- **Next step**: design the permission model + warehouse-scoping convention before writing any code.

## Next Claude session should
Item 3 (sockets) is built and verified but sitting on `feature/realtime-sockets` — check whether it's been merged to `claude` yet; if not, that's likely the first thing to confirm/finish. After that, mail (4) is next per user confirmation — has open scope questions to confirm before building. Push notifications (5) needs its own architecture pass before coding.
