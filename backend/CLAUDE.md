# backend/: working rules
Deep reference: `backend.md` (read only the section you need). Module context: `src/modules/<m>/CONTEXT.md` where it exists.

## Layering (§17)
- **Services never touch Mongoose.** Only `*.repository.mongoose.ts` may, through an interface + DI token in `repositories/<name>.repository.ts`, bound with `{ provide: TOKEN, useClass }`.
- **Repository methods are bespoke**, with no generic `IRepository<T>`. They return plain types and take `ctx?: TransactionContext`.
- **Repos hold no business rules.** The service fetches, validates and computes; the repo atomically `$set`s the computed value.
- **Transactions:** use `UnitOfWork.runInTransaction`. A method that might run inside another transaction takes `ctx?` and never opens its own.
- **IDs:** app-generated strings from `IdGeneratorService` (§16). Never sort by `_id`; sort by `createdAt`.

## Security and tenancy
- **Auth is global.** Routes need a token unless marked `@Public()`. Use `@Roles()` for role checks.
- **Every by-id fetch-then-return/mutate calls `assertSameAgency()`** (`common/utils/tenant.util.ts`).
- **Gated writes** re-check the feature or limit server-side through `AgenciesService.hasFeature()`. Record each gate in `../featureGating.md`.
- **Errors:** throw `AppException` with a stable `code` and an English message. Never localize.

## PII (DPDP)
- Encrypted at rest:
  - User `email`, `phone`, `address`, `location`, `currentLocation`
  - Attendance `clockInLocation` / `clockOutLocation`
  - `PendingManagerAction.payload.dto` phone, address, location
  - Format: `enc:v1:<keyId>:…`, AES-256-GCM.
- **Email and phone lookup uses only `emailHash` / `phoneHash`** (HMAC blind index). Never put a raw email or phone in a filter.
- **`find` and `.populate()` decrypt automatically** (`users/schemas/user-pii.plugin.ts`). **A raw `$lookup` does not:** call `decryptUserPii()` on the result. Don't use `insertMany`/`bulkWrite` on User (backend.md §20). Aggregations can't regex-match or sort on encrypted fields.
- **New personal data must also be erased:** if you store a name, contact, location or free text about a user, add it to `modules/account-deletion` and to the `/privacy` page.
- **Never log PII**: no email, phone, address, location or message bodies. Log ids instead.

## Mongoose landmines (§12; read the full text before writing a schema)
1. Every schema declares `@Prop({ type: String }) _id: string`. Refs are `SchemaTypes.String`.
2. Cylinder-type keys contain `.` (e.g. `"14.2"`), so quantity maps are `type: Object`, never a Mongoose `Map`.
3. A nested class needs its own `@Schema({ _id: false })` + `SchemaFactory`, or its defaults won't apply.
4. A nullable `@Prop` (`string | null`) needs an explicit `type:`, or boot fails.
5. `select: false` doesn't strip `.create()` results or `$lookup` output. Strip secrets explicitly.
6. A missing `exports:` in a module only fails at a live boot. Boot the app after wiring a module.

## Verify
`npx tsc --noEmit`, `npx jest --runInBand` (parallel workers run out of memory on this machine), and a live boot (`npm run start:dev`) for any schema or module change. Specs sit next to their source files and use `new Service(...)` with `jest.fn()` repo mocks.
