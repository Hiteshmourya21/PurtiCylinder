# PurtiCylinder — Session State

_Last updated: 2026-09-14._ Read `CLAUDE.md` first for orientation, then this file for what's actually in flight.

## Where things stand

The core product (backend + admin/user/delivery frontend portals + utility portal) is functionally complete per `futureImprovement.md`'s "Progress so far" log. This session's focus has been the "database independence" initiative — both phases of it are now DONE and merged to `claude`. No urgent bugs known beyond what's listed in `backend/backend.md` §14 and `frontend/frontend.md` §11.

Git workflow established this session: feature branches off `claude`, commit per completed unit, merge to `claude` once verified. `main` gets a batch of features later (not yet decided when).

## Active initiatives — status

### 1. Database independence — DONE (Phase 1a + Phase 2), merged to `claude`
- **Goal**: remove MongoDB-specific coupling from the domain model so swapping providers later doesn't require rewriting business logic.
- **Phase 1a** (`backend/backend.md` §16): every document `_id` is an app-generated human-readable string (`{agencyId}-{entityCode}-{seq}`, e.g. `purti-o-000042`) instead of Mongo ObjectId. Merged via `feature/db-independence-string-ids`.
- **Phase 2** (`backend/backend.md` §17): every service now goes through a repository interface + `UnitOfWork` instead of injecting a Mongoose `Model`/`Connection` directly — all 10 modules converted (Plans, AddOns, Notifications, Users, Agencies, Warehouses, Ledger, PickupRequests, Orders, Analytics), Orders (highest-risk) done last and unchanged in behavior. Merged via `feature/db-repository-abstraction`.
- **Verified live end-to-end both phases**: full order lifecycle (including a credit/udhar payment, specifically re-exercising the transaction-join scenario documented in backend.md §12 lesson 4), cancel-with-stock-return, free-text search, payments aggregation, agent stats, dashboard/comparison/usage analytics, utility-portal custom-agency-ID flows. All correct. See `superpower/2026-09-14-1930-string-id-migration.md` and (Phase 2's entry — add when written).
- **Not done / possible Phase 3** (not designed, not requested yet): no second real database provider exists or was proven against — this abstraction has never been exercised against anything but MongoDB. The `.`-key-rejecting Mongoose `Map` type and nested-schema-default gotchas from `backend.md` §12 are schema-shape issues a repository layer doesn't touch; a real second provider would still need its own strategy for those. `IdGeneratorService` also stays Mongoose-specific (its `Counter`-collection mechanism), deliberately not abstracted in Phase 2.
- **Reminder pattern for next time a schema/service changes**: every module now follows `modules/<name>/repositories/<x>.repository.ts` (interface + DI token) + `<x>.repository.mongoose.ts` (impl) — a new service must not add `@InjectModel`/`@InjectConnection` directly; add a repository method instead. Grep `InjectModel\|InjectConnection` under `--include="*.service.ts"` should always return nothing.

### 2. App → WebView shell (not started, blocked on user input)
- Already on the roadmap (`futureImprovement.md` §5, last phase). User confirmed intent to build a thin RN shell that just opens a WebView pointed at UAT/PROD URLs, modeled on `Refrence/MeraDhandaApp`.
- **Blocked**: user said "I will explain the details once we start building this" — do not start scaffolding until that briefing happens.

### 3. Mail notification service (not started)
- **Goal**: provider-independent mail-sending abstraction (adapter pattern per `CLAUDE.md` §5), Brevo (free tier, 300/day) as the first/only provider for now.
- **Scope requested**: onboarding email on user creation (admin creates a delivery agent or customer; agency self-registers an admin) — welcome message + description + login credentials + site link. Plus a "change password" option added to Settings for all roles.
- **Open questions for user** (ask before building):
  - Should the temp/initial password be auto-generated and emailed, or does admin set it and it's just echoed in the email?
  - Does `Agency` self-registration (`POST /auth/register-agency`) also get a welcome email, or only admin-created sub-users?
  - Where does the Brevo API key live — `.env` var, added to `backend/.env.example`.
- **Next step**: confirm scope questions above, then design the adapter interface (`MailProvider` interface + `BrevoMailProvider` impl, mirroring the repository-pattern convention now established for persistence) and where onboarding-email triggers hook into existing `UsersService`/`AuthService` create flows.

### 4. New sellable add-ons/features — user decisions captured, not yet planned/built
- Context: product currently has one paid add-on (`liveTracking`); need more to actually sell the product beyond "inventory + staff management."
- **Scheduled reports**: admin configures a schedule, report gets emailed automatically. Depends on item 3 (mail service) existing first.
- **Warehouse-manager role**: scoped to one warehouse (count expandable via plan/add-on, managed through the utility portal like other limits). **User decided**: fully granular permission toggles (not presets) — admin checks/unchecks individual permissions per manager (order creation, verification, cancellation, agent/user creation, etc.), matching the curated-key pattern already used for plan features (`KNOWN_FEATURE_KEYS`-style, not open-ended JSON).
- **Not yet designed**: the actual permission-key list, whether this is a new `Role` enum value (`warehouse_manager`) or a permission-array layered on top of `admin`, and — the real architectural gap — a warehouse manager needs warehouse-level scoping in addition to `assertSameAgency`'s agency-level scoping, which no existing convention covers yet.
- **Next step**: design the permission model + warehouse-scoping convention before writing any code; this is a bigger lift than it looks given the scoping gap.

## Next Claude session should
Check with the user which initiative to pick up next (2, 3, or 4) — none is currently in progress. If resuming initiative 4, start with the warehouse-scoping design question above before touching code, since it's a new pattern this codebase doesn't have a precedent for yet.
