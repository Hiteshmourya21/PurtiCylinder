# PurtiCylinder — Session State

_Last updated: 2026-09-14._ Read `CLAUDE.md` first for orientation, then this file for what's actually in flight.

## Where things stand

The core product (backend + admin/user/delivery frontend portals + utility portal) is functionally complete per `futureImprovement.md`'s "Progress so far" log — live-tested end-to-end, including the `liveTracking` add-on with real backend enforcement. No urgent bugs known beyond what's listed in `backend/backend.md` §14 and `frontend/frontend.md` §11 ("Known Gaps / Deliberately Deferred").

This session's job so far: set up the persistent-context system (`CLAUDE.md`, this file, `superpower/`) per the user's request, and open discussion on 4 new initiatives. **No code has been changed yet this session.**

## Active initiatives — status

### 1. Database independence (Phase 1a DONE — human-readable string IDs; Phase 2+ not started)
- **Branch**: `feature/db-independence-string-ids` (off `claude`, not yet merged to `main`). Per user instruction: keep committing feature work to this branch; merge to `main` only once a batch of features is ready to deploy.
- **Goal**: remove MongoDB-specific coupling from the domain model so swapping providers later doesn't require rewriting business logic.
- **Phase 1a — DONE, verified live end-to-end 2026-09-14.** Plan: `C:\Users\amdev\.claude\plans\robust-whistling-gadget.md`. Full writeup: `backend/backend.md` §16.
  - Every document `_id` is now `{agencyId}-{entityCode}-{seq}` (zero-padded 6 digits, e.g. `purti-o-000042`) instead of Mongo ObjectId. Agency's own `_id` is the prefix (platform-admin-settable custom value, or auto `ag000001`/`ag000002`/...). Entity codes incl. one added mid-implementation that the original plan missed: `fm`=FactoryMovement (see backend.md §16).
  - New `backend/src/common/identifiers/` module (`Counter` schema, `IdGeneratorService`, `id-format.util.ts`, `IsGeneratedId()` validator). All 12 schemas + ~10 services' create-sites converted. `AuthService.provisionAgency` simplified (agency ID allocated up front, no more null-agency-then-patch). `CreateAgencyForPlatformDto` (optional `customId`) wired into `POST /platform/agencies`.
  - **Unplanned but necessary side fix**: `tsconfig.json`'s `declaration: true` removed — the new `_id: string` schema fields pushed several Mongoose-inferred types past the TS declaration-printer's serialization limit (TS7056, ~40 call sites). Not a real type error, and this backend has no `.d.ts` consumers (`node dist/main`) — see backend.md §16 before ever re-enabling it.
  - **Verified**: `tsc --noEmit` clean, `npm run build` clean, dev Atlas DB (`purticylinder_dev`) wiped + reseeded, full order lifecycle live-tested end-to-end against a standalone instance on port 5099 (login → create customer/agent → agency config → factory-in stock → place/assign/pickup/in-transit/deliver-with-payment → customer+admin verify → completed), `GET /analytics/dashboard` + `/analytics/comparison` (heaviest `$lookup` usage) both correct, and utility-portal custom-agency-prefix creation + duplicate-prefix rejection (`AGENCY_ID_ALREADY_IN_USE`, 409) both confirmed. See `superpower/2026-09-14-1930-string-id-migration.md` for the full session writeup.
  - **Note for next session**: the user already runs a persistent `node dist/main` on port 5000 (started outside any Claude session, likely their normal dev workflow) — it was running STALE pre-migration code against the freshly-wiped/reseeded DB after this change. It was left untouched (not mine to restart without asking), but it will error on any request touching an ID-shaped field until the user restarts it with the new `dist/` build. Mention this if picking work back up.
- **Phase 2+ (not designed yet)**: an actual repository/abstraction interface in front of Mongoose (per-entity repository pattern), and a strategy for re-solving the other Mongoose-specific gotchas in `backend/backend.md` §12 (the `.`-key-rejecting `Map` type, nested-schema defaults, transaction-session joining) for a hypothetical second provider.

### 2. App → WebView shell (not started, blocked on user input)
- Already on the roadmap (`futureImprovement.md` §5, last phase). User confirmed intent to build a thin RN shell that just opens a WebView pointed at UAT/PROD URLs, modeled on `Refrence/MeraDhandaApp`.
- **Blocked**: user said "I will explain the details once we start building this" — do not start scaffolding until that briefing happens.
- Prerequisite per the roadmap: `/user` and `/delivery` web portals should be the actual full replacement for `App/`'s screens before the shell is worth building (they already are, per `frontend/frontend.md` — this may already be satisfied, worth confirming with user when this phase starts).

### 3. Mail notification service (not started)
- **Goal**: provider-independent mail-sending abstraction (adapter pattern per `CLAUDE.md` §5), Brevo (free tier, 300/day) as the first/only provider for now.
- **Scope requested**: onboarding email on user creation (admin creates a delivery agent or customer; agency self-registers an admin) — welcome message + description + login credentials + site link. Plus a "change password" option added to Settings for all roles.
- **Open questions for user** (ask before building):
  - Should the temp/initial password be auto-generated and emailed, or does admin set it and it's just echoed in the email? (Security: emailing a plaintext password is common but worth confirming they're OK with it, vs. e.g. a set-password link.)
  - Does `Agency` self-registration (`POST /auth/register-agency`) also get a welcome email, or is "admin" in scope 4 referring only to sub-admins/staff created by an existing admin?
  - Where does the Brevo API key live — `.env` var, added to `backend/.env.example`.
- **Next step**: confirm scope questions above, then design the adapter interface (`MailProvider` interface + `BrevoMailProvider` impl) and where onboarding-email triggers hook into existing `UsersService`/`AuthService` create flows.

### 4. New sellable add-ons/features (discussion in progress)
- Context: product currently has one paid add-on (`liveTracking`); need more to actually sell the product beyond "inventory + staff management."
- User's two candidate ideas:
  a. **Scheduled reports** — admin configures a schedule (interval), report gets emailed automatically. Depends on item 3 (mail service) existing first.
  b. **Warehouse-manager role** — scoped to one warehouse (count expandable via plan/add-on, managed through the utility portal like other limits), with admin able to grant/revoke granular permissions per manager (order creation, order verification, order cancellation, delivery-agent/customer creation, etc.).
- **Not yet discussed**: full permission list for (b), whether it's a new `Role` enum value or a permission-bitmask/array on top of a role, how it interacts with existing `assertSameAgency`-style scoping (a warehouse-manager needs warehouse-scoping in addition to agency-scoping — new pattern, not covered by existing conventions), pricing/packaging of both as add-ons vs. plan-tier features.
- **Next step**: this was flagged as "let's discuss" — surface a recommendation to the user on both ideas (permission model shape for warehouse-manager especially, since it's the bigger architectural lift) before any implementation starts.

## Verification performed this session
- None yet — no code changed. Read-only exploration of existing docs + `Role` enum + confirmed no mail dependency currently in `backend/package.json`.

## Next Claude session should
1. If continuing initiative 4's discussion: pick up from the recommendation given in-conversation (see chat — not yet written back into this file since discussion was still live when this was last saved).
2. Otherwise, check with user which of the 4 initiatives to actually start building, and update this file's status for that item to "in progress" with a real implementation plan before writing code.
