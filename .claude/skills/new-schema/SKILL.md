---
name: new-schema
description: Checklist for adding or changing a Mongoose schema/repository in backend/. Use before creating a new collection, adding fields, or writing a repository.
---
# New or changed schema checklist
- [ ] Declare `@Prop({ type: String }) _id: string`. The id comes from `IdGeneratorService.generateId(code, agencyId, ctx)`; add a new entity code in `common/identifiers/id-format.util.ts`.
- [ ] Refs are `SchemaTypes.String`. Nullable props get an explicit `type:`.
- [ ] Cylinder-type quantity maps are `type: Object`, never a Mongoose `Map` (keys like `"14.2"`).
- [ ] Nested classes get `@Schema({ _id: false })` + `SchemaFactory.createForClass`.
- [ ] Tenant-scoped means an `agency` field (indexed), plus `assertSameAgency()` in every by-id service path.
- [ ] Add compound indexes for the real list queries (`agency` + status/date). Avoid single-field-only indexes.
- [ ] **PII?** Personal data must be encrypted through the PII crypto service, and any lookup field needs a blind-index hash. Never log PII.
- [ ] Add the repository interface + token in `repositories/<name>.repository.ts`, the Mongoose implementation in `<name>.repository.mongoose.ts`, and pass `ctx?` everywhere.
- [ ] Module: register `MongooseModule.forFeature`, bind the repo provider, and **`exports`** anything other modules inject.
- [ ] Verify with `npx tsc --noEmit`, `npx jest` and **a live boot** (missing exports and bad types only fail at boot).
- [ ] Update the module `CONTEXT.md` (create it from `docs/templates/module-context.md` if missing).
