# Rules for one person (branch `v2/personal-permissions`)
- `User.permissionOverrides`: only the rules that differ from Settings. Missing or null means "same as Settings", so old users need no migration.
- `resolvePermissions(config, person)` in `users/permissions/personal-permissions.ts` is the only place that decides. `OrdersService.permissionsOf` uses it for taking, completing, loading extra, giving extra and cancelling.
- `PATCH /users/:id/permissions`, owner only. Null removes a rule. A rule that isn't for that role is refused (`PERMISSION_NOT_FOR_ROLE`).
- `GET /agency/configuration` gives an agent or a customer the rules that apply to them, so their screens needed no change. It moved to `MyConfigurationController` in the users module, which can read both.
- "Complete orders" and "Load more" keep three choices, including "With your approval".
- `problemReportDays` stays agency-wide: it is a time limit, not a permission.
- Screen: `PersonPermissions.tsx`, on the Profile tab of agents and customers. A new rule: add it to `Permissions`, `PERMISSIONS_BY_ROLE`, the DTO and `ROWS`.
