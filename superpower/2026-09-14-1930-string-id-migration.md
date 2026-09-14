# Human-Readable String IDs (Database Independence, Phase 1a)

**Date**: 2026-09-14

## What was being built or changed

First concrete step of the "database independence" initiative (see `CLAUDE.md`/`todo.md`, and the discussion under item 1 of the four initiatives raised this session): replaced MongoDB's auto-generated `ObjectId` as the identity/foreign-key mechanism across the entire backend with app-generated, human-readable string IDs.

## Why it was required

User's own framing: to normalize the code toward database independence, foreign keys should be plain, portable strings (`agencyId`, `userId`, `orderId`, etc.) rather than a Mongo-specific `ObjectId` type — the last real Mongo-specific type left in the domain model, and previously the source of a whole documented bug class (`backend/backend.md` §12 lesson 1: `Types.ObjectId` vs `SchemaTypes.ObjectId` silently degrading to `Mixed`).

## What was implemented

- New format: `{agencyId}-{entityCode}-{seq}` for agency-scoped entities (e.g. `purti-o-000042`), `{entityCode}-{seq}` for platform-level entities (Plan, AddOn, platform-admin User). An Agency's own `_id` has no code — it IS the prefix (platform-admin-settable custom value at creation, validated + uniqueness-checked, or auto `ag000001`/`ag000002`/...).
- New `backend/src/common/identifiers/` module: `Counter` schema + `IdGeneratorService` (atomic per-scope `$inc` sequence, optional `ClientSession` join, zero-padded 6-digit sequences) + `id-format.util.ts` (entity-code table, agency-ID pattern, generated-ID pattern) + `IsGeneratedId()` class-validator decorator (replaced the one `@IsMongoId()` usage in the codebase).
- All 12 Mongoose schemas converted: explicit `@Prop({ type: String }) _id: string`, every `ref` field `SchemaTypes.ObjectId` → `SchemaTypes.String`.
- All ~10 services that create documents updated to generate `_id` explicitly before `.create()`. ~30 now-dead `new Types.ObjectId(...)` casts removed from aggregation/query code (agencies, analytics, ledger, orders, notifications, users, warehouses services) — plain string equality works directly now.
- `AuthService.provisionAgency` simplified as a side effect: previously created the admin user with `agency: null`, then created the Agency, then patched `admin.agency` in afterward (a workaround for needing the admin's ObjectId before the Agency existed). Now the agency ID is allocated up front, so both documents get correct cross-references from the start — no patch step.
- New `CreateAgencyForPlatformDto` (extends the self-serve `RegisterAgencyDto` with an optional `customId`), wired only into `PlatformAgenciesController` (`POST /platform/agencies`) — self-serve signup never exposes a custom-prefix option, per user's explicit instruction.

## Important files/modules affected

`backend/src/common/identifiers/*` (new), all 12 `*.schema.ts` files, `agencies.service.ts`, `auth.service.ts` + `auth.module.ts` + `platform-agencies.controller.ts` + new `create-agency-for-platform.dto.ts`, `users.service.ts`, `warehouses.service.ts`, `orders.service.ts`, `ledger.service.ts`, `notifications.service.ts`, `pickup-requests.service.ts`, `plans.service.ts`, `add-ons.service.ts`, `analytics.service.ts`, plus every affected module's `*.module.ts` (added `IdentifiersModule` import), `common/interfaces/authenticated-user.interface.ts`, `common/utils/tenant.util.ts` (type-signature narrowing only), `backend/tsconfig.json`.

## Important architectural decisions

- ID generation happens explicitly in service code (caller passes `_id` into `.create()`), not via a Mongoose schema hook — matches this codebase's existing "explicit, auditable, no magic" convention (same philosophy as `assertSameAgency`).
- Sequence numbers zero-padded to 6 digits specifically so lexicographic string comparison never diverges from numeric order past single digits — since these IDs are no longer chronologically sortable the way ObjectId was, the rule going forward is "never sort by `_id`, always sort by `createdAt`."
- An agency's ID is immutable once set — every child entity's `_id` embeds it as a literal prefix, so a rename would mean rewriting every document that agency owns. Out of scope for this phase; flagged in backend.md.
- `IdentifiersModule` imports the `Agency` schema directly via `MongooseModule.forFeature` rather than importing `AgenciesModule` — avoids a circular module dependency, since `AgenciesModule` imports `PlansModule`/`AddOnsModule`, both of which need `IdentifiersModule`.

## Problems encountered

1. **Missed entity code**: the original plan's entity-code list (agreed with the user via AskUserQuestion) omitted `FactoryMovement` — caught mid-implementation before it could collide with `Warehouse`'s `w` code (which would have made warehouse IDs and movement IDs indistinguishable). Added `fm` as a new code, documented the correction in `backend/backend.md` §16 rather than silently fixing it.
2. **TS7056 declaration-serialization errors**: adding explicit `_id: string` to every schema pushed several Mongoose-inferred document/query return types past the TypeScript declaration-printer's internal length limit, surfacing as ~40 errors across ~15 controllers/services once typecheck actually ran (not real type errors — this fires only when `declaration: true` forces the checker to also validate `.d.ts`-serializability). Root-caused it correctly rather than annotating every call site: this backend has no `.d.ts` consumers (`start:prod` runs `node dist/main`), so `declaration: true` in `tsconfig.json` was serving no purpose. Removed it; typecheck went clean immediately.
3. **Background-task flakiness during verification**: two early `npx tsc`/`node` background runs via the harness's tracked `run_in_background` came back empty or got silently killed by something outside this session; switched to running the local `node_modules/.bin/tsc` binary directly in the foreground, which completed normally. Separately, an ad hoc `(cmd &)`-style manual backgrounding (used before realizing the tool's own `run_in_background` flag was the right mechanism) left an orphaned `node dist/main` process squatting on a test port — found via `Get-NetTCPConnection`/`Get-CimInstance Win32_Process` and killed since it was mine, not the user's.
4. **Pre-existing unrelated process on port 5000**: discovered the user already has their own `node dist/main` running on port 5000 (started outside this session, not by any command here) — left it alone and ran the verification instance on port 5099 instead, rather than assume it was safe to touch. That process is now serving stale pre-migration code against the newly-reseeded DB; flagged in `todo.md` for the user to restart when convenient.

## Tests/build/verification performed

`tsc --noEmit` clean, `npm run build` (`nest build`) clean. Dev Atlas DB (`purticylinder_dev`) wiped and reseeded (`npm run seed`) — confirmed new-format IDs (`ag000001`, `ag000001-u-000001`, `p-000001`, etc.). Full live smoke test via curl against a standalone instance on port 5099: admin login → create customer + delivery agent → set agency cylinder price → factory-in warehouse stock (`FactoryMovement` write, confirms the `fm` code fix) → place order (admin-on-behalf) → assign agent → pickup → in-transit → deliver with cash payment → customer verify → admin verify → `completed`. Also verified `GET /analytics/dashboard` and `/analytics/comparison` (heaviest aggregation/`$lookup` usage in the codebase) return correct joined data, and the utility portal's custom-agency-ID flow (`POST /platform/agencies` with `customId: "sharma"` succeeds; a second request with the same `customId` correctly gets `409 AGENCY_ID_ALREADY_IN_USE`).

## Remaining work / known issues

- Phase 2 (an actual repository/abstraction layer in front of Mongoose, and a strategy for the other Mongoose-specific gotchas in backend.md §12) is not designed yet.
- The user's own long-running `node dist/main` on port 5000 needs a restart to pick up this change (see "Problems encountered" #4) — not done automatically, by design.
- Not yet merged to `main` — per the user's stated workflow, this stays on `feature/db-independence-string-ids` until a batch of features is ready to ship together.

## Exact recommended next step

Confirm with the user whether to (a) keep building more features on this branch before merging anything to `main`, or (b) merge this one now since it's a complete, verified, self-contained unit. Otherwise, move to the next initiative from the four raised this session (mail notification service, warehouse-manager role, or the App→WebView shell) per whatever the user prioritizes next.
