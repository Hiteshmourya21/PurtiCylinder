# PurtiCylinder — Session State

_Last updated: 2026-09-15._ Read `CLAUDE.md` first for orientation, then this file for what's actually in flight. This file is a **roadmap, not a design doc** — detailed architecture/implementation decisions live in `superpower/` (or the module docs), referenced from here rather than duplicated.

## Where things stand

The core product (backend + admin/user/delivery frontend portals + utility portal) is functionally complete per `futureImprovement.md`'s "Progress so far" log. Database independence, the Android WebView shell + single-session enforcement, and real-time sockets (items 1–3 below) are DONE and merged to `claude`. Mail + change password and push notifications (items 4–5) are DONE and built on `feature/mail-and-push`, awaiting the user's verification/merge. **Per the user, items 1–5 together are "core module and setup" — once merged, the user will share a full feature list + future vision, and work moves to monetization features (item 6 and beyond).** User is doing device build/verification themselves throughout (`App/deploy.md` covers UAT/prod build + Firebase/Play Store deploy).

Git workflow established: feature branches off `claude`, commit per completed unit, merge to `claude` once verified. `main` gets a batch of features later (not yet decided when).

**Naming note**: the product is being renamed — the mobile app moves from `PurtiCylinder` to **CylinderKhata**; the user's own architecture brief also refers to the backend/web platform as "GasFlow Pro." Which name applies to which layer (app vs. whole platform) hasn't been confirmed — using "CylinderKhata" for the app shell per the explicit rename instruction until told otherwise. No repo-wide rename has been done.

## Active initiatives — status

### 1. Database independence — DONE
See `backend/backend.md` §16 (string IDs) and §17 (repository/unit-of-work pattern), plus `superpower/2026-09-14-1930-string-id-migration.md` and `superpower/2026-09-14-2100-repository-pattern-migration.md`. Nothing pending here.

### 2. App → WebView shell (React Native, "CylinderKhata") — DONE
Built and merged to `claude`: Phase 1 (stability — bare RN CLI, New Architecture, API 36, UAT/prod build flavors) and Phase 2 (auth/session native↔web bridge), plus backend single-session enforcement (admin: independent web+app slots; delivery agent: one slot total). See `App/app.md` for the shell architecture and `superpower/2026-09-14-2330-rn-shell-and-session-enforcement.md` for what was built/verified. `App/deploy.md` + `App/scripts/` cover UAT/prod builds and Firebase App Distribution / Play Store deploy. User is doing on-device build/verification themselves. Real-time/sockets were deliberately deferred out of this phase — see `superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md`, now item 3 below.

### 3. Real-time / sockets — DONE
Built on `feature/realtime-sockets`, not yet merged to `claude` (awaiting user verification). A NestJS `RealtimeGateway` (`backend/src/modules/realtime/`) hooks into `NotificationsService.create()` — the single existing choke point every notification-triggering call site already funnels through — and emits a thin `{type, notificationId, relatedOrder, relatedCustomer}` event to a JWT-authenticated per-user Socket.IO room. Frontend: `useRealtimeInvalidation` hook wired into the admin/user/delivery `AuthWrapper`s, invalidating the same React Query keys (`["notifications"]`, `["orders"]`) the existing mutations already use. See `superpower/2026-09-14-2345-realtime-sockets.md` for what was built and the live end-to-end verification performed. No Redis — single backend instance, per the architecture doc.

### 4. Mail notification service — DONE
Built on `feature/mail-and-push`, not yet merged to `claude` (awaiting user verification). Configurable adapter (`backend/src/common/mail/`) — Brevo + a console-log fallback today, one new class + one factory case to add a provider later. Onboarding email on agency self-signup, platform-created agencies, and admin-created delivery-agent/customer accounts, with a role-specific portal login link. Change password added to Settings/Account on all three portals. See `superpower/2026-09-15-0100-mail-and-change-password.md`.

### 5. Push notifications — DONE (code only, unverified end-to-end)
Built on `feature/mail-and-push`, not yet merged. Hooks into the same `NotificationsService.create()` choke point as sockets — covers every notification type, confirmed via `AskUserQuestion`. Backend: `backend/src/common/push/` (FCM + a noop fallback), device-token registry on `User`. RN shell: `@react-native-firebase/messaging`, relays the token to the web app over the bridge (native never calls the backend itself). See `superpower/2026-09-15-0200-push-notifications.md` and `App/app.md` §8 for the one-time Firebase setup the user still needs to do (`google-services.json` + a backend service-account key) — no real FCM send has been verified, only the full pipeline up to the send call.

### 6. New sellable add-ons/features — user decisions captured, not yet planned/built
- **Scheduled reports**: admin-configured, emailed automatically. Depends on item 4.
- **Warehouse-manager role**: fully granular permission toggles (user's decision), scoped to one warehouse. Open architectural gap: needs warehouse-level scoping on top of the existing agency-level `assertSameAgency` convention — no precedent for this in the codebase yet.
- **Next step**: design the permission model + warehouse-scoping convention before writing any code.

## Next Claude session should
Check whether `feature/mail-and-push` has been merged to `claude` yet (items 4–5) — if not, that's the first thing to confirm. Once merged, expect the user to share a full feature list + future vision and pivot to monetization features (item 6, "New sellable add-ons/features," is the only one currently captured — likely to be superseded/expanded by whatever the user shares).
