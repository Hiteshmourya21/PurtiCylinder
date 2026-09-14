# Repository / Unit-of-Work Abstraction (Database Independence, Phase 2)

**Date**: 2026-09-14

## What was being built or changed

Second step of the "database independence" initiative (Phase 1a was the human-readable string IDs, see the earlier `2026-09-14-1930-string-id-migration.md` entry). This phase replaced every service's direct Mongoose dependency (`@InjectModel`, `@InjectConnection`) with a repository interface + a `UnitOfWork` abstraction, per the user's explicit instruction to convert **all** modules — including `OrdersService`, the highest-risk one — in a single pass, not a phased/partial rollout.

## Why it was required

User's own framing: "separating database call in service to db interface normalization for easier switching of DB and data consistency." Every service previously called `.find()/.create()/.aggregate()/.populate()/session.withTransaction()` directly on an injected Mongoose model — coupling business logic to Mongoose specifically, not just "a document database." One service (`OrdersService`) even reached into another module's raw Mongoose model via `UsersService.getModel()`, a real encapsulation leak independent of the database-swapping goal.

## What was implemented

- Core abstraction (`backend/src/common/persistence/`): `TransactionContext` (opaque marker), `UnitOfWork` (`runInTransaction`, DI token `UNIT_OF_WORK`), `MongooseUnitOfWork` implementation, `MongooseTransactionContext` + `unwrapSession()` (the only sanctioned way to get a raw `ClientSession` back out). Registered in a `PersistenceModule`.
- All 10 modules converted to `modules/<name>/repositories/<x>.repository.ts` (interface + DI token) + `<x>.repository.mongoose.ts` (impl), bound via `{ provide: TOKEN, useClass: MongooseImpl }`: Plans, AddOns, Notifications, Users, Agencies, Warehouses (two repositories: `Warehouse` + `FactoryMovement`, distinct aggregates), Ledger, PickupRequests, Orders (three repositories: `Order` + `CylinderTransaction` + `OrderEvent`), Analytics (pure reporting, no business rules to separate).
- Converted in dependency order, bottom-up, riskiest last: Plans/AddOns → Notifications → Users (removes `getModel()`) → Agencies → Warehouses → Ledger (first `UnitOfWork.runInTransaction` producer) → PickupRequests → Auth (`provisionAgency` becomes a full producer, orchestrating three repositories under one transaction) → Orders (last, most care) → Analytics.
- `UsersService.getModel()` deleted. Its six call sites (all in `orders.service.ts`, for delivery-agent/consumer inventory mutation and a transactional udhar-limit read) now go through new `UsersService.findByIdOrThrow(id, ctx?)` / `setInventory(id, data, ctx?)` methods.
- `LedgerService` dropped its direct `@InjectModel(User.name)` too — the udhar-balance read/write and outstanding-total aggregation moved to new `UsersService.setUdharBalance()` / `getUdharOutstandingSummary()` methods, since Users owns that collection.

## Important files/modules affected

Every `backend/src/modules/*/` directory gained a `repositories/` subfolder. `backend/src/common/persistence/` is new. `orders.service.ts`, `users.service.ts`, `ledger.service.ts`, and `auth.service.ts` had the most substantial rewrites; the rest were largely mechanical once the pattern was set.

## Important architectural decisions

- **Business rules stay in services; only reads/writes/aggregations move into repositories.** A repository method never contains a throwable business rule — it fetches, or it atomically `$set`s a caller-computed final value. `WarehousesService.adjustStock()` (and its `UserRepository`/`OrderRepository` analogues) all follow: fetch current value via repo → compute new value + validate in the service (unchanged logic) → repo call to persist the final value.
- **Repository `create()` methods generate their own `_id`** internally via `IdGeneratorService`, rather than the service computing one and passing it in (a refinement over how Phase 1a originally did it) — keeps ID generation, a persistence-mechanics concern, fully inside the persistence layer.
- **The fetch-mutate-`markModified()`-save pattern became an atomic `$set`** everywhere it appeared (`WarehouseRepository.setStock`, `UserRepository.setInventory`, `OrderRepository.update`) — same observable outcome (the service already computes the complete final value), fewer round-trips, no `markModified` footgun.
- **`IdGeneratorService` deliberately NOT converted** to its own interface/repository in this pass — already small, single-purpose, and isolated; repository implementations call it directly and unwrap the transaction context themselves. Flagged as a possible Phase 3 nicety, not required now.
- **The Orders conversion's key realization**: since a fetched `Order` becomes a plain object (not a live Mongoose document) once it comes from a repository, in-place field mutation (`order.quantity[type] -= qty`, `paymentHistory.push(...)`) still works identically in plain JS — so almost none of the actual business-logic body needed rewriting. Only the final `await order.save()` became `await this.orders.update(id, {...changed fields...}, ctx)`. This is what made converting the highest-risk module safe to do without a line-by-line logic rewrite.

## Problems encountered

None significant — the design questions were resolved during planning (see the approved plan, now superseded by this file and backend.md §17), and the mechanical conversion went smoothly once the pattern was established on the first few modules. `tsc --noEmit` and `nest build` stayed clean after every single module's conversion (verified incrementally, not just at the end).

## Tests/build/verification performed

After every module: `tsc --noEmit` clean. At the end: `nest build` clean, plus a full live smoke test against a standalone instance (port 5098, user's own port-5000 process left untouched until the very end) — order lifecycle through a **credit/udhar payment** specifically to re-exercise the cross-service transaction-join scenario that caused the double-charge deadlock bug documented in `backend.md` §12 lesson 4 (`OrdersService.deliver()`'s transaction calling `LedgerService.chargeOrderToCredit(..., ctx)`, which must join rather than start its own transaction) — confirmed correct via the resulting ledger statement. Also verified: cancel-with-stock-return (warehouse stock math correct), free-text order search (`$lookup` aggregation), the payments `$facet` pipeline, agent cash-in-hand/cylinder-stats/activity, all three analytics endpoints (dashboard/comparison/usage), and the utility portal's agency list/detail (populated plan+owner+add-ons) plus custom-agency-ID create/duplicate-rejection flow.

## Remaining work / known issues

- No second real database provider exists or was proven against — this whole abstraction has only ever run against MongoDB. Its actual DB-portability is unverified beyond "the interface boundary now exists in the right place."
- The `.`-key-rejecting Mongoose `Map` type and nested-schema-default gotchas (`backend.md` §12) are schema-shape issues, not call-site issues — untouched by this phase, would need their own strategy for a real second provider.
- `IdGeneratorService` stays Mongoose-specific by design (see above).

## Exact recommended next step

Per `todo.md`: no initiative is currently in progress. The next session should check with the user which of the remaining three (App→WebView shell, mail notification service, new sellable add-ons — specifically the warehouse-manager role) to pick up. If it's the warehouse-manager role, the warehouse-level scoping question (on top of the existing agency-level `assertSameAgency` convention) needs a design pass before any code — it's a genuinely new pattern this codebase doesn't have a precedent for.
