# PurtiCylinder Backend — Architecture

_Rewritten 2026-09-12 as part of the SaaS revamp (see `futureImprovement.md` at the repo root for the full roadmap and rationale). This replaced the original Express/JS backend in place — see git history before this date for the old implementation, and the "Legacy" section below for a summary of what changed and why._

## 1. Tech Stack

| Concern | Choice |
|---|---|
| Framework | NestJS 10 (Express platform), TypeScript, CommonJS |
| Database | MongoDB Atlas (free tier), Mongoose 8 |
| Auth | JWT access + refresh tokens (`@nestjs/jwt`, `passport-jwt`), bcrypt password hashing |
| Validation | `class-validator` / `class-transformer` DTOs on every endpoint, enforced globally via `ValidationPipe` |
| Docs | Swagger (`@nestjs/swagger`), served at `/docs` outside production |
| Security | `helmet`, global rate limiting (`@nestjs/throttler`), CORS allowlist via `CORS_ORIGINS` |
| Tests | Jest (unit), Jest + Supertest (e2e against the full Nest DI graph) |

**Deliberately pinned to the NestJS 10.x line, not 12.x**: NestJS 12's published packages are ESM-only, which breaks the CommonJS/Jest toolchain and would require a much larger, separate migration (explicit `.js` extensions on every relative import, Vitest instead of Jest). The remaining `npm audit` findings on this version line are confined to `@nestjs/cli`'s build-time tooling (webpack, inquirer, qs — pulled in by Angular schematics, never shipped to the running server) and are accepted as tracked technical debt rather than forcing a breaking, ESM-only upgrade. Revisit when doing a deliberate ESM migration.

## 2. Why This Was Rewritten

The original Express/JS backend (documented in git history) had: committed secrets in git, multiple unauthenticated/IDOR endpoints, broken aggregations referencing non-existent fields, no request validation, no tests, and inconsistent naming. Patching all of that incrementally was judged less effective than a clean rewrite on a more structured framework — see `futureImprovement.md` §0 for the original bug list this rewrite closes.

## 3. Folder Structure

```
backend/
  src/
    main.ts                    bootstrap: helmet, CORS, global ValidationPipe, Swagger
    app.module.ts               root module wiring + global guards/filters
    health.controller.ts        GET /health (public)
    config/
      configuration.ts          env var -> typed config object
    common/
      enums/                    Role, OrderStatus, PaymentStatus, PaymentMethod, LedgerEntryType, CylinderMovementType, FactoryMovementType
      decorators/                @Roles(), @Public(), @CurrentUser()
      guards/                    JwtAuthGuard (global, opt-out via @Public), RolesGuard (global)
      filters/                   AllExceptionsFilter — normalizes every error to {success,code,message,errors?}
      exceptions/                AppException + typed subclasses (NotFound/Forbidden/Unauthorized/Conflict)
      interfaces/                AuthenticatedUser (shape of req.user)
      utils/                     tenant.util (assertSameAgency)
      theme/                     default-theme.ts — DEFAULT_THEME token set, mirrored on the frontend
    modules/
      auth/                      AuthService/Controller, JwtStrategy, register-agency/login/refresh/me
      agencies/                  Agency schema + config (cylinder types, pricing, udhar defaults) + theme resolution + resolved-plan endpoint
      plans/                     Plan schema (limits/features JSON) + platform-admin CRUD
      warehouses/                Warehouse + FactoryMovement schemas, stock adjustment/transfer logic
      users/                     User schema + CRUD (admin manages delivery agents & consumers)
      orders/                    Order + CylinderTransaction schemas, full order lifecycle
      ledger/                    LedgerEntry schema — the udhar (debt) ledger
      analytics/                 Admin dashboard aggregates
    seed/seed.ts                 idempotent: default Plan + demo agency/admin/warehouse
  test/                          e2e tests (require a reachable MONGO_URL)
```

## 4. Auth Model — Secure by Default

Every route requires a valid access token **unless explicitly marked `@Public()`** (`JwtAuthGuard`, applied globally via `APP_GUARD`). This directly closes the old backend's biggest security gap, where auth was opt-in per route and analytics/order-creation endpoints were accidentally public. `RolesGuard` (also global) checks an optional `@Roles(...)` decorator; no decorator means any authenticated role passes.

Roles (`common/enums/role.enum.ts`): `platform_admin` (utility portal, not agency-scoped), `admin` (agency owner/staff), `delivery_agent`, `consumer`.

Tokens: short-lived access token + longer-lived refresh token, both returned in the JSON response body (not cookies) — this keeps the same auth flow usable by the web frontend, the future WebView-wrapped mobile app, and Swagger/API testing without cookie/CORS complications. Revisit cookie+CSRF if/when the web frontend specifically wants it.

## 5. Multi-Tenancy

`Agency` is the tenant boundary. Every tenant-scoped document (`User`, `Warehouse`, `Order`, `LedgerEntry`, `FactoryMovement`, `CylinderTransaction`) carries an `agency` ref. **Convention enforced in code**: any service method that fetches a document by id and returns/mutates it must call `assertSameAgency()` (`common/utils/tenant.util.ts`) against the caller's agency before doing anything with it. This is a deliberate, explicit, auditable pattern rather than a "magic" generic interceptor — grep for `assertSameAgency` to see every enforcement point when adding new tenant-scoped resources.

## 6. Configurability & Plans

- **Agency-level business config** (`Agency.config`): cylinder types, pricing mode, default cylinder prices, default udhar limit, currency, default locale — editable by the agency admin via `PATCH /agency/config`. No more hardcoded cylinder-size/pricing constants.
- **Plan & feature flags** (`modules/plans`): a `Plan` has open-ended `limits` (e.g. `maxWarehouses`) and `features` (e.g. `multiWarehouse`, `udharManagement`) JSON objects. `Agency.plan` + `Agency.planOverrides` resolve into an effective config via `GET /agency/configuration`. Services re-check limits/features on every gated write (e.g. `WarehousesService.create` checks the `multiWarehouse` feature and `maxWarehouses` limit) — client-side gating is UX only.
- Plan CRUD lives under `/platform/plans`, gated to `platform_admin` — this is the API surface the future utility portal (Phase 6) will call.

## 7. Multi-Warehouse Support

`Warehouse` replaces the old flat `inventory` field on the admin's own user document. Each warehouse tracks `filledStock`/`emptyStock` per cylinder type. `WarehousesService.adjustStock()` is the single choke point for all stock mutations (factory exchanges, order pickup/cancellation) and throws on any change that would go negative. `FactoryMovement` records one-directional exchanges with the external refill factory (`filled_in` increases filled stock, `empty_out` decreases empty stock — recorded as separate events since quantities sent/received rarely match exactly).

## 8. Udhar (Debt) Management

`LedgerEntry` (`modules/ledger`) is an append-only, audited ledger — replacing the old mutable `credit.current` counter. Every entry records `type` (`udhar_given` | `payment_received` | `order_credit_charge` | `adjustment`), the signed `amount`, and the resulting `balanceAfter`; `User.udharBalanceCache` is kept in sync inside the same Mongo transaction as the ledger write. Endpoints: `GET /ledger/outstanding` (platform-wide "amount to receive" for the agency), `GET /ledger/customers/:id` (statement), `POST /ledger/customers/:id/udhar`, `POST /ledger/customers/:id/repayment`.

**Limit enforcement is two-tier, not a single hard block** (Phase 4f, reworked from the original "throw the moment you'd exceed it" behavior):
- `LedgerService.recordEntry()` takes `blockOnExceed` (default `true`). Admin's own manual `giveUdhar()` keeps the hard block — an admin who's about to knowingly exceed a customer's limit gets stopped outright.
- `OrdersService.deliver()`'s credit charge calls `chargeOrderToCredit()` with `blockOnExceed: false` — a real-world delivery is never held up by a limit check; the debt is recorded regardless, `exceededLimit` comes back on the result, and `CREDIT_LIMIT_EXCEEDED` alerts fire to every admin **and** the customer. The limit is instead enforced at order *completion* (`OrdersService.verifyAdmin()` — see §9): a customer over their limit blocks their orders from reaching `completed` until an admin raises the limit or the balance is repaid.

## 9. Order Lifecycle — Delivery, Payment, and Two-Step Verification (Phase 4f)

`pending` → `assigned` (admin picks a delivery agent) → `pickedup` (stock moves warehouse → agent's truck inventory, inside a Mongo transaction) → `in-transit` → `delivered` / `partial-delivery` → **`delivered`** (fully delivered, awaiting verification) → **`completed`** (both verifications passed) / `cancelled`.

**Truck inventory is a shared pool, not per-order.** `User.filledInventory` on a delivery agent accumulates across every order they've picked up from a warehouse, and `deliver()` decrements from that same pool — so an agent carrying stock for orders A+B can legitimately run short on order B if they over-delivered on A. `deliver()` validates `agent.filledInventory[type] >= deliveredQuantity[type]` for every cylinder type **before** touching anything, throwing `INSUFFICIENT_TRUCK_INVENTORY` — previously this wasn't checked at all, so an agent could "deliver" cylinders they didn't have and the truck inventory would silently go negative.

**Payment is decoupled from delivered quantity.** An agent can collect money for the *whole order* on a visit where they only hand over *part* of it (e.g. deliver 15 of 20 cylinders but collect payment for all 20) — `deliveredQuantity` and `payment.amount` are independent inputs to the same `deliver()` call. If `payment.method` is omitted, it defaults to `credit` (udhar) rather than silently dropping the amount. A payment that exceeds what the order still owes doesn't inflate `amountCollected` past `totalAmount` — the excess is held on `Order.pendingRepaymentAmount` and does **not** touch the customer's `udharBalanceCache` until an admin verifies the order (see below) — an agent can't unilaterally grant a "confirmed" repayment that was never reconciled.

**Two-step verification gates `completed`:**
1. `PATCH /orders/:id/verify-customer` (consumer, own order only) — sets `customerVerifiedAt`. Requires `status === 'delivered'`. Idempotent.
2. `PATCH /orders/:id/verify-admin` (admin) — does **not** require step 1 to have happened first (customer confirmation is informational context for admin, not a gate — a decision made explicitly to avoid an unresponsive customer blocking an order forever). Inside one transaction: applies any `pendingRepaymentAmount` as a real ledger repayment, **then** checks the customer's `udharBalanceCache` against their `udharLimit` — if still over, the whole transaction (repayment included) rolls back and `UDHAR_LIMIT_EXCEEDED_BLOCKS_COMPLETION` is thrown, so admin sees exactly what's blocking it. If under limit, sets `adminVerifiedAt`, flips `status` to `completed`, and `isDone = true` (isDone is **only** ever true at this point now — not merely "fully delivered", which was its old meaning).

`GET /orders/agent/:agentId/cash-in-hand` (admin) sums cash payments across that agent's orders where `adminVerifiedAt` is still null — "how much cash is this agent currently holding that I haven't reconciled yet." `GET /orders/agent/:agentId/activity` (admin) is that agent's own event-log slice (`actor === agentId`), date-filterable, for their profile page.

A `CylinderTransaction` DROP is recorded for **every** delivery including partial ones — the old backend silently skipped this for partial deliveries — plus a PICKUP transaction if empties were collected. `cancel` returns any already-picked-up stock to the source warehouse and is blocked once an order reaches `delivered`, `completed`, or `cancelled`. Pricing is resolved per cylinder type as: customer's `cylinderPrices` override → agency's `config.defaultCylinderPrices` → `0` (no more guessed `type * 100` formula — an agency must explicitly configure its prices).

## 10. Error Shape & i18n Strategy

Every error response is `{ success: false, code: "SOME_STABLE_CODE", message: "English fallback", errors?: [...] }` (`AllExceptionsFilter`). The backend **never localizes messages** — the frontend's i18n layer will translate by `code` (falling back to the English `message` if a translation is missing), keeping localization ownership on one side. This is why domain exceptions always carry a machine-stable `code` (see `common/exceptions/app.exception.ts`) rather than just a message string.

## 11. Theming (Phase 4)

`Agency.theme` stores sparse overrides (`{ light?: {...}, dark?: {...} }`) on top of `DEFAULT_THEME` (`common/theme/default-theme.ts`) — an agency only needs to store the handful of tokens it actually customizes (usually just `primary`/`primaryForeground`). `GET /theme` resolves the effective theme for the caller's agency (or `DEFAULT_THEME` with no agency, e.g. `platform_admin`); `PATCH /agency/theme` (admin only) lets an agency customize its brand color, gated behind the `whiteLabel` plan feature — same re-check-on-every-write discipline as every other plan-gated action. Colors are plain CSS color strings (hex here); no color-space conversion happens anywhere in this pipeline, since a CSS custom property accepts any valid color format.

## 12. Hard-Won Mongoose Lessons (read before touching schemas)

Five real, previously-undiscovered bugs were found via live end-to-end testing against a real database (not just typecheck/build/unit-test verification) during Phase 4. All are now fixed, but the underlying gotchas are easy to reintroduce, so they're documented explicitly here:

1. **`type: Types.ObjectId` in `@Prop()` silently produces a `Mixed` field, not an `ObjectId` field.** `Types.ObjectId` (imported from `'mongoose'`) is the *value* class used to construct id instances; the *schema-type descriptor* Mongoose actually needs in `@Prop({ type: ... })` is `SchemaTypes.ObjectId` (also from `'mongoose'`). Using the wrong one compiles fine and even *mostly* works (assigning a real ObjectId instance still gets stored as one), which is exactly what made this so easy to miss — but any string id passed to `.create()`/a query filter is stored/matched as a literal string instead of being cast, breaking `.aggregate()` `$match` stages, cross-tenant type consistency, and any strict equality check. **Every ref field in every schema must use `type: SchemaTypes.ObjectId`** — grep for `SchemaTypes.ObjectId` to see the pattern.
2. **Mongoose's `Map` schema type hard-rejects any key containing `.`.** This is a client-side Mongoose restriction, not a MongoDB one (MongoDB 5.0+ allows dots in field names). Since every cylinder-quantity field in this domain is keyed by cylinder type — and the standard Indian domestic LPG cylinder is **"14.2" kg** — this made the `Map` type a non-starter for `Warehouse.filledStock/emptyStock`, `User.cylinderPrices/filledInventory/emptyInventory`, `Order.quantity/originQuantity`, `CylinderTransaction.cylinders`, and `FactoryMovement.quantities`. All of these are `type: Object` (`Record<string, number>`) instead. **Plain-Object (Mixed) fields don't get automatic change-tracking on in-place mutation** — every place that does `doc.someObjectField[key] = value` must call `doc.markModified('someObjectField')` before `.save()`, or the change silently never persists.
3. **A nested Mongoose class needs its own `@Schema()` to actually apply field defaults.** `AgencyConfig` was originally a plain class with `@Prop()`-decorated fields but no `@Schema()` of its own; `Agency.config` accordingly came back `undefined` from every read (not even `{}`) since Mongoose had no sub-schema to cast the nested object through, so none of `AgencyConfig`'s individual field defaults ever applied. Fix: `@Schema({ _id: false })` on the nested class, `SchemaFactory.createForClass()` it separately, and reference that resulting schema (not the bare class) as the parent field's `type`.
4. **A service that starts its own `session.withTransaction()` must never be called from inside another transaction's callback without explicitly joining that transaction.** `LedgerService.recordEntry()` originally always opened its own session. Called from within `OrdersService.deliver()`'s own transaction (for a credit-method payment), two concurrent transactions ended up trying to lock the same customer document — a deadlock that the MongoDB driver's automatic transient-transaction retry then "resolved" by **silently retrying the entire outer callback from scratch, multiple times**, each retry creating its own independent, already-committed ledger entry (since the inner transaction wasn't part of the outer atomic unit and couldn't be rolled back by the outer retry). The result: real double/triple-charging of a customer's udhar balance with no error ever surfacing to the caller. Fixed by giving `recordEntry()`/`giveUdhar()`/`recordRepayment()`/`chargeOrderToCredit()` an optional `session` parameter to join an existing transaction instead of always starting a new one. **Any service method that takes a Mongo action and might be called from inside another transaction should accept an optional `ClientSession` parameter for this reason** — `WarehousesService.adjustStock()` already did; `LedgerService` didn't, and that gap is what caused this.
5. **`select: false` on a schema field only guards future *queries* — it does nothing for the document `.create()` just handed back to you in memory.** `UsersService.createTenantUser()` returned the raw `.create()` result directly, which still had `passwordHash` populated in memory (it was just assigned during construction), leaking the bcrypt hash straight into the `POST /users` API response. Fixed by stripping it explicitly (`const { passwordHash, ...safe } = created.toObject()`) before returning — the same way `authController.sanitize()` already did for login/register.

## 13. Phase 4b–4e: Demo-Readiness Additions

Built to support a full customer→admin→agent→customer live demo across all three frontend portals. All of it reuses the existing schemas/services described above — no new top-level infrastructure.

- **`OrderEvent`** (`modules/orders/schemas/order-event.schema.ts`) — an append-only event log written by `OrdersService.logEvent()` at every lifecycle transition (created/assigned/picked_up/in_transit/delivered/partial_delivery/cancelled/payment_recorded). Powers `GET /orders/:id/activity`, the order-detail timeline in every portal.
- **`Notification`** (`modules/notifications/`) — capped per-recipient at 200 (`trimOldest()`, fire-and-forget on write), written through the single choke point `NotificationsService.create()` so a future real push-notification integration only needs to hook in there, not at every call site. `OrdersService` fans notifications out to all agency admins and the relevant consumer at the right moments. `GET /notifications`, `/notifications/unread-count`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.
- **`DeliveryController`** (`modules/delivery/`) — cross-cutting delivery-agent concerns that don't belong to `/orders` or `/users`: `PATCH /delivery/location` (overwrites `User.currentLocation` — **no history collection**, by design, to keep MongoDB Atlas M0 usage small), `PATCH /delivery/availability`, `GET /delivery/nearby-orders` (haversine-sorted, unassigned orders near the calling agent), `GET /delivery/active-agents` (admin-only, agents with a non-null `currentLocation` — feeds the admin live-tracking map).
- **`FactoryMovement` generalized into a full inventory audit trail** — beyond the original factory-exchange use case, `WarehousesService.recordMovement()` is now the single choke point every stock change goes through (factory in/out, inter-warehouse transfer, order dispatch/return, manual adjustment), each writing a `filledChange`/`emptyChange` (signed deltas) record with `relatedWarehouse`/`relatedOrder`/`relatedAgent` context. `GET /warehouses/movements` (paginated, filterable by type/warehouse), `GET /warehouses/movements/export` (CSV), `POST /warehouses/:id/adjust` (manual correction, requires a reason).
- **Ledger transactions endpoint** — `LedgerService.listTransactions()` / `GET /ledger/transactions` (+ `/export`) exposes an agency-wide, filterable, paginated view over the existing `LedgerEntry` collection for the admin Transactions page — no new schema.
- **Free-text order search** — `OrdersService.listForUser()` branches into an aggregation pipeline (`$lookup` consumer+deliveryAgent, `$match` on name/phone/id) only when a `search` term is present, keeping the simple/fast `find()` path for the common no-search case.
- **CSV export utility** (`common/utils/csv.util.ts`) — dependency-free `toCsv()`, used by every `/export` endpoint above plus `/users/export`. Exports are generated on-demand and never stored, per the storage-efficiency constraint.
- **IDOR fix**: `GET /orders/:id/activity` originally took no ownership check at all (only `GET /orders/:id` did) — a consumer could read another customer's order timeline by id. Found while wiring this endpoint into the new `/user` portal; fixed by reusing `getDetailForUser`'s ownership check before returning the event log. **Known remaining gap**: that same ownership check only restricts the `consumer` role — a `delivery_agent` can currently view any order's detail/activity/tracking within their own agency, not just orders assigned to them. Not a cross-tenant leak (agency-scoped), but worth tightening before this is anything more than a demo.
- **Date-range filter bug fix** (`common/utils/date-range.util.ts`, Phase 4f): `?to=2026-09-12` from a plain `<input type="date">` parses as UTC midnight at the *start* of that day; used as a bare `$lte`, it silently excluded every record from that day — which made "filter by date" look completely broken for anything happening today, the single most common thing an admin would filter for. `normalizeDateRange()` floors `from` to 00:00:00.000 and ceils `to` to 23:59:59.999 of their respective days; wired into `OrdersService.listForUser` and `LedgerService.listTransactions` (analytics's own date range already did this correctly, which is what made the other two stand out as broken by comparison).

## 14. Known Gaps / Deliberately Deferred

- Refresh tokens are not rotated or blacklisted on use — acceptable for now given short access-token lifetimes, revisit if refresh-token theft becomes a real threat model concern.
- No file upload support yet (no multer usage) — when adding document/photo uploads, re-run `npm audit` first, since `multer`'s currently-unpatched advisories become relevant the moment it's actually wired up.
- No CSRF protection — irrelevant while tokens are body-based rather than cookie-based; revisit if the frontend moves to cookie-based auth.
- Seed script (`npm run seed`) creates one demo agency; no multi-agency seed data yet for testing cross-tenant isolation manually.
- Empty-object Mixed fields (e.g. a brand-new warehouse's `filledStock`) aren't persisted to MongoDB until the first write that actually populates them — the in-memory default (`{}`) is applied on document construction either way, so reads via `?? 0`/`?? {}` fallbacks are always safe, but a `.lean()` read of a never-yet-mutated document won't show the key at all. Not a bug to fix, just don't be surprised by it.
- A dedicated lint-fixes/type-fixes pass has been explicitly deferred until the full demo feature set is functionally complete (`npx tsc -p tsconfig.build.json --noEmit` is clean throughout every phase; ESLint has not had a dedicated pass).
- **Pickup is still one atomic dispatch, not a repeatable partial pickup.** `markPickedUp` moves an order's *entire* `originQuantity` from warehouse to the agent's truck pool in one call (and fails outright with `INSUFFICIENT_STOCK` if the warehouse doesn't have that much). A real agent physically loading a partial truckload and returning for more later is instead modeled indirectly: the truck pool is shared across every order an agent has picked up, so as long as *some* order's pickup put enough stock in the pool, delivery-time validation (`INSUFFICIENT_TRUCK_INVENTORY`) is what actually gates what they can hand over. This covers the common case without a bigger redesign, but doesn't let an agent do "pick up 15 now, 5 more after a second warehouse trip" *for the same order* when the warehouse itself is short — a real repeatable/partial pickup flow would need `markPickedUp` to accept a quantity and be callable more than once. Flagged rather than built, given the scope already covered this round.
- The udhar-limit check at order completion (`verifyAdmin`) uses the resolved customer's own `udharLimit` field — it does not fall back to `Agency.config.defaultUdharLimit` the way price resolution does elsewhere. A customer with `udharLimit: null` is treated as unlimited at the completion gate, matching `LedgerService.recordEntry`'s existing behavior, but worth knowing if an agency expects the *agency* default to apply here too.
- The `/delivery` role-scoping gap noted in §13 (agents can view any agency order's detail, not just their assigned ones).

## 15. Environment Variables

See `.env.example`. Notably: `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` fall back to `JWT_SECRET`/`${JWT_SECRET}_refresh` if unset, so the already-rotated single secret from the pre-rewrite `.env` continues to work without immediate changes — but setting distinct secrets is recommended before going to production with real users.

## 16. Human-Readable String IDs (Database Independence, Phase 1a)

_2026-09-14._ First step of the "database independence" initiative (see root `CLAUDE.md`/`todo.md`): every document's `_id` is now an app-generated, human-readable string instead of MongoDB's auto-generated `ObjectId` — the last real Mongo-specific type in the domain model, and the source of the ObjectId-vs-Mixed landmine in §12 lesson 1 (which this fully retires: there's no more `Types.ObjectId`/`SchemaTypes.ObjectId` distinction to get wrong, since every ref field is now plain `SchemaTypes.String`).

**Format**: agency-scoped entities are `{agencyId}-{entityCode}-{seq}` (e.g. `purti-o-000042`); platform-level entities with no owning agency (`Plan`, `AddOn`, the platform-admin `User`) are `{entityCode}-{seq}` (e.g. `p-000001`). An `Agency`'s own `_id` has no entity code — it **is** the prefix every entity it owns is built from. It's either a custom value set by a `platform_admin` at creation time (`POST /platform/agencies`, validated for format and uniqueness — `AGENCY_ID_ALREADY_IN_USE` / `INVALID_AGENCY_ID`), or auto-generated (`ag000001`, `ag000002`, ...); self-serve signup (`POST /auth/register-agency`) always auto-generates. Once set, an agency's ID is not renameable — every child entity's `_id` embeds it as a literal prefix, so renaming would mean rewriting every document that agency owns, which is out of scope for this phase.

**Entity codes** (`common/identifiers/id-format.util.ts`, `ENTITY_CODES`): `u`=User, `o`=Order, `w`=Warehouse, `l`=LedgerEntry, `n`=Notification, `ct`=CylinderTransaction, `oe`=OrderEvent, `pr`=PickupRequest, `fm`=FactoryMovement, `p`=Plan, `ao`=AddOn.

**Mechanism** (`common/identifiers/`): `IdGeneratorService` is the single place every `_id` is generated — inject it and call `generateId(entityCode, agencyId, session?)`, `generatePlatformId(entityCode, session?)`, or (only from `AuthService.provisionAgency`) `generateAgencyId(customId?, session?)`. Under the hood, a tiny `Counter` collection (`{_id: scopeKey, seq: number}`) backs an atomic `findOneAndUpdate({$inc: {seq: 1}}, {upsert: true})` per `(agency, entityType)` pair — the classic Mongo-autoincrement idiom. Sequence numbers are **zero-padded to 6 digits** so lexicographic string comparison never diverges from numeric order past single digits (`purti-o-000002` < `purti-o-000010`, unlike unpadded `purti-o-2` vs `purti-o-10`) — since these IDs are no longer chronologically sortable the way ObjectId was, **never sort by `_id` — always sort by `createdAt`** (every schema still has real timestamps). Every generator method takes an optional `ClientSession`, same convention as `LedgerService` (§12 lesson 4): an ID allocated inside a transaction that later rolls back just leaves a harmless gap in the sequence, never a duplicate.

Because `_id` is now app-generated rather than Mongo-assigned, **every schema explicitly declares `@Prop({ type: String }) _id: string;`** (opts out of Mongoose's automatic ObjectId `_id`, which has no default generator for a String type — so it must always be supplied on `.create()`, an explicit choice matching this codebase's "no magic" philosophy for `assertSameAgency`). A create call that forgets to pass `_id` fails loudly (Mongoose validation error), not silently.

**Nice side effects of the switch**: `AuthService.provisionAgency` lost its old create-admin-with-`agency:null`-then-patch-it-in workaround — the agency's ID is now allocated up front (before either document is created), so the admin user's `_id`/`agency` can be set correctly in one shot. Order reference numbers shown to users (`order._id.slice(-6).toUpperCase()` in `verifyCustomer`/`verifyAdmin`) now reliably show the zero-padded sequence portion instead of an arbitrary ObjectId tail.

**Side effect: `declaration` turned off in `tsconfig.json`.** Adding an explicit `_id: string` to every schema pushed several Mongoose-inferred document/query return types past the type-declaration printer's internal length limit (`TS7056: The inferred type of this node exceeds the maximum length the compiler will serialize`) across ~15 controllers/services. This is a declaration-emit-only limitation, not a real type error — and this backend has no `.d.ts` consumers (`start:prod` runs `node dist/main`, a compiled service, not a published library), so `declaration: true` was serving no purpose here. Removed rather than annotating ~40 call sites for a feature nothing uses.

**Scope of this phase**: identity/foreign-keys only. The other Mongoose-specific gotchas in §12 (the `.`-key-rejecting `Map` type forcing `type: Object`, nested-schema-needs-its-own-`@Schema()`, transaction-session joining) are still Mongoose-specific and unaddressed — a real second-database-provider effort would need a strategy for each of those too, plus an actual repository/abstraction layer in front of the current direct `@InjectModel` usage throughout every service. Not designed yet; revisit once this phase is verified working end-to-end. No data migration was written for this change — the dev database was wiped and reseeded instead (see `todo.md`).

## 17. Repository / Unit-of-Work Abstraction (Database Independence, Phase 2)

_2026-09-14._ Second step of the "database independence" initiative. Every service now goes through a repository interface + a `UnitOfWork` instead of injecting a Mongoose `Model`/`Connection` directly — confirmed by `grep -rln "InjectModel\|InjectConnection" modules --include="*.service.ts"` returning nothing. This is a **structural refactor only**: every business rule, error code, and edge case from §8–§9 (udhar limits, order-lifecycle gating, truck-inventory checks, etc.) is unchanged — only how a value gets read from/written to the database changed shape.

**Core abstraction** (`common/persistence/`):
- `TransactionContext` — an empty marker interface. Services pass it around without knowing what's inside; only a repository's own Mongoose implementation is allowed to unwrap it back into a real `ClientSession` (`mongoose/mongoose-transaction-context.ts`'s `unwrapSession()`).
- `UnitOfWork` (`runInTransaction<T>(work: (ctx) => Promise<T>): Promise<T>`, DI token `UNIT_OF_WORK`) — replaces the `connection.startSession()`/`session.withTransaction()`/`session.endSession()` boilerplate that used to be duplicated in `auth.service.ts`, `ledger.service.ts`, and six places in `orders.service.ts`. `MongooseUnitOfWork` is the only implementation; registered once in `PersistenceModule`, imported by any module with a transaction-starting service.
- `IdGeneratorService` (§16) was **deliberately left as Mongoose-specific** in this pass — it's already small and single-purpose. Repository implementations call it directly and `unwrapSession(ctx)` first.

**Repository convention**, applied to all 10 modules (Plans, AddOns, Notifications, Users, Agencies, Warehouses, Ledger, PickupRequests, Orders, Analytics): interface + DI token colocated at `modules/<module>/repositories/<name>.repository.ts` (e.g. `WarehouseRepository`, `WAREHOUSE_REPOSITORY`), Mongoose implementation at `<name>.repository.mongoose.ts`, bound in the module via `{ provide: TOKEN, useClass: MongooseImpl }`. Methods are bespoke to what the service actually needs — never a generic `IRepository<T>` CRUD box — take/return plain interface types (no `Types.ObjectId`, no Mongoose `Document`), and take an optional `ctx?: TransactionContext` wherever the old code took `session?: ClientSession`. `create()` methods generate their own `_id` internally (via `IdGeneratorService`) rather than have the service compute one and pass it in — a further simplification over §16's original service-generates-the-id approach.

**The business-rule/persistence split**, the actual design decision every conversion followed: a repository method never contains a throwable business rule. `WarehousesService.adjustStock()`/`UsersService`'s inventory callers all follow the same shape — fetch the current record via the repository, compute the new value and every validation check in the service (exactly as before), then call a repository method that **atomically `$set`s the caller-computed final value** (`WarehouseRepository.setStock()`, `UserRepository.setInventory()`/`setUdharBalance()`, `OrderRepository.update()`). This replaced the old fetch-mutate-`markModified()`-save dance with a single atomic update in every case — same observable outcome, no more markModified footgun, one fewer round-trip.

**`UsersService.getModel()` is gone.** It used to be `OrdersService`'s escape hatch into the raw `User` Mongoose model, for delivery-agent/consumer inventory mutation and a transactional udhar-limit read — six call sites, all in `orders.service.ts`. Every one now goes through `UsersService.findByIdOrThrow(id, ctx?)` / `setInventory(id, data, ctx?)`, added specifically for this. Similarly, `LedgerService` dropped its direct `@InjectModel(User.name)` — the udhar-balance read/write and the outstanding-total aggregation moved to `UsersService.setUdharBalance()`/`getUdharOutstandingSummary()`, since Users is the module that actually owns that collection.

**Orders (the highest-risk module) converted last, unchanged in behavior.** The mechanical trick that made this safe: a fetched `Order` is now a plain object, not a live Mongoose document — plain-object field mutation (`order.quantity[type] -= qty`, `paymentHistory.push(...)`) works identically to before in JS, so almost none of the actual business-logic body needed rewriting. Only the final persistence step changed: `await order.save()` became `await this.orders.update(order._id, { ...the fields that changed... }, ctx)`. `AuthService.provisionAgency` also became the first real `UnitOfWork.runInTransaction` **producer** (as opposed to a consumer threading an existing `ctx` through), orchestrating `UserRepository`/`AgencyRepository`/`WarehouseRepository` under one transaction it no longer manages itself.

**Verified live end-to-end** (same method as §16): full order lifecycle including a **credit/udhar payment** — specifically chosen to re-exercise the exact cross-service transaction-join scenario that caused the double-charge deadlock bug in §12 lesson 4 (`OrdersService.deliver()`'s `UnitOfWork.runInTransaction` calling `LedgerService.chargeOrderToCredit(..., ctx)`, which joins the same transaction rather than starting its own) — plus cancel-with-stock-return, the free-text order search (`$lookup` aggregation), the payments `$facet` pipeline, agent cash-in-hand/cylinder-stats/activity, the dashboard/period-comparison/usage analytics endpoints, and the utility portal's custom-agency-ID create/list/detail flows. All correct.

**Not done in this phase** (see root `todo.md` for a possible Phase 3): no second real database provider exists or was proven against; the `.`-key-rejecting `Map` type and nested-schema-default gotchas from §12 are schema-shape issues a repository layer doesn't touch, so a real second provider would still need its own strategy for them.
