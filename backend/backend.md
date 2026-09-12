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
      utils/                     tenant.util (assertSameAgency), cylinder-map.util
    modules/
      auth/                      AuthService/Controller, JwtStrategy, register-agency/login/refresh/me
      agencies/                  Agency schema + config (cylinder types, pricing, udhar defaults) + resolved-plan endpoint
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

`LedgerEntry` (`modules/ledger`) is an append-only, audited ledger — replacing the old mutable `credit.current` counter. Every entry records `type` (`udhar_given` | `payment_received` | `order_credit_charge` | `adjustment`), the signed `amount`, and the resulting `balanceAfter`; `User.udharBalanceCache` is kept in sync inside the same Mongo transaction as the ledger write. `LedgerService.giveUdhar()` and `chargeOrderToCredit()` enforce the customer's `udharLimit` (falling back to the agency's configured default). Endpoints: `GET /ledger/outstanding` (platform-wide "amount to receive" for the agency), `GET /ledger/customers/:id` (statement), `POST /ledger/customers/:id/udhar`, `POST /ledger/customers/:id/repayment`.

## 9. Order Lifecycle

`pending` → `assigned` (admin picks a delivery agent) → `pickedup` (stock moves warehouse → agent's truck inventory, inside a Mongo transaction) → `in-transit` → `delivered` / `partial-delivery` (stock moves agent → consumer, a `CylinderTransaction` DROP is recorded for **every** delivery including partial ones — the old backend silently skipped this for partial deliveries — plus a PICKUP transaction if empties were collected; a `credit`-method payment writes an `order_credit_charge` ledger entry). `cancel` returns any already-picked-up stock to the source warehouse. Pricing is resolved per cylinder type as: customer's `cylinderPrices` override → agency's `config.defaultCylinderPrices` → `0` (no more guessed `type * 100` formula — an agency must explicitly configure its prices).

## 10. Error Shape & i18n Strategy

Every error response is `{ success: false, code: "SOME_STABLE_CODE", message: "English fallback", errors?: [...] }` (`AllExceptionsFilter`). The backend **never localizes messages** — the frontend's i18n layer will translate by `code` (falling back to the English `message` if a translation is missing), keeping localization ownership on one side. This is why domain exceptions always carry a machine-stable `code` (see `common/exceptions/app.exception.ts`) rather than just a message string.

## 11. Known Gaps / Deliberately Deferred

- Refresh tokens are not rotated or blacklisted on use — acceptable for now given short access-token lifetimes, revisit if refresh-token theft becomes a real threat model concern.
- No file upload support yet (no multer usage) — when adding document/photo uploads, re-run `npm audit` first, since `multer`'s currently-unpatched advisories become relevant the moment it's actually wired up.
- No CSRF protection — irrelevant while tokens are body-based rather than cookie-based; revisit if the frontend moves to cookie-based auth.
- Analytics module covers only the admin dashboard aggregate so far; per-agent/per-consumer detail views (ported from the old `analytics.controller.js`) are a Phase 3/4 frontend-driven addition.
- Seed script (`npm run seed`) creates one demo agency; no multi-agency seed data yet for testing cross-tenant isolation manually.

## 12. Environment Variables

See `.env.example`. Notably: `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` fall back to `JWT_SECRET`/`${JWT_SECRET}_refresh` if unset, so the already-rotated single secret from the pre-rewrite `.env` continues to work without immediate changes — but setting distinct secrets is recommended before going to production with real users.
