# Intelligence Pro — MVP (2026-09-16)

User gave a full, detailed product spec for Intelligence Pro (deterministic analytics/reporting/insights, explicitly no AI/LLM layer) and asked for an implementation assessment before coding, then the MVP itself. Built end to end in one session: backend module, frontend module, feature gating, Action Center integration, docs.

## What was reused vs. built new

Per the spec's explicit instruction to build on existing Analytics/Managing Pro rather than duplicate:

- **Reused as-is**: `AnalyticsService` (dashboard KPIs, period comparison, agent performance, top customers), `AttendanceService.listForAgency`, `PerformanceTargetsService.listForUser` (already returns computed achievement), `LedgerService.listTransactions`/`getCustomerStatement`, `toCsv()`, `ExportCsvButton`/`useCsvDownload`, `DateRangeFilter`, `hasFeature()`/`assertSameAgency`, the repository/DI-token pattern, `KNOWN_ADDON_FEATURE_KEYS`, `recharts` charts.
- **New, because nothing existed**: per-customer/per-agent date-ranged order aggregations (`IntelligenceRepository`, same "pure reporting, query models directly" exception `AnalyticsRepository` already established), the `InsightAction` persistence model backing the Action Center (previously frontend-only, no backend model), the comparison/insight-rule engines.

## Architecture

`backend/src/modules/intelligence/`:
- `schemas/insight-action.schema.ts` — the shared, dismissible-recommendation model from `premiumModules.md` §4 (entity code `ia`). Deliberately generic (`type`/`relatedEntityType` are free strings) so Delivery Pro/Managing Pro can write to it later without a schema change. **Real bug caught by an actual boot test, not just `tsc`**: `string | null` fields without an explicit `@Prop({ type: String })` throw `CannotDetermineTypeError` at runtime — `reflect-metadata` emits `Object` (not `String`) as the design-type for any union including `null`, unlike a plain string-literal enum union (which emits `String` and is why `PerformanceTarget.period` never needed this). `tsc --noEmit` and `nest build` both stayed green through this; only an actual app boot caught it.
- `repositories/intelligence.repository.ts(.mongoose.ts)` — customer/agent stats, date-ranged status breakdown, ledger net-change (period-scoped Udhar movement, not a reconstructed point-in-time balance — simpler and always correct), agency-wide last-order-date map for inactivity detection.
- `repositories/insight-action.repository.ts(.mongoose.ts)` — upsert-by-`dedupeKey` (`type:relatedEntityId:periodKey`) so regenerating a report doesn't spam duplicate Action Center rows; a dismissed/actioned row's status is never reset by a re-upsert.
- `lib/comparison.util.ts` — `compareMetric()`, generalizing the % delta already inlined in `AnalyticsService.getPeriodComparison`. Direction is `increase | decrease | unchanged | insufficient_data`, with a 0.5% noise floor.
- `lib/insight-rules.ts` — the deterministic insight engine (`Metric + Current + Previous + Rules = Insight`, per spec §10). A shared `growthInsight()` helper handles the "10%+ move, direction-aware good/bad news" pattern for orders/revenue/Udhar/attendance/completion-rate; customer inactivity and agent target-achievement get their own explicit rules. 10% noise floor — "avoid noisy insights" per spec.
- `intelligence-report.service.ts` — the report generator. Business report composes `AnalyticsService` + `LedgerService` + `WarehousesService` + `AttendanceService`/`PerformanceTargetsService` (only when the agency also has `managingPro` — gracefully omitted otherwise, never errors) + agency-wide inactivity detection. Customer/agent reports use `IntelligenceRepository`'s new aggregations. Every report's warning/critical insights get persisted to `InsightAction` as a side effect (info-level insights stay report-only — Action Center would otherwise fill with routine good news).
- `intelligence.controller.ts` — `GET /intelligence/dashboard` and `GET /intelligence/reports/business` return **identical data** (same method call) — the dashboard is just the report generator's business-report option pre-selected, per the spec's own "generic report generator, don't build three parallel architectures" instruction (§7).
- Gated by a new `intelligencePro` add-on/feature key (`AgenciesService.hasFeature()`, same pattern as `deliveryPro`/`managingPro`) on every endpoint — see `featureGating.md`.

**No job scheduler was introduced.** `@nestjs/schedule` still isn't installed (confirmed, matches `premiumModules.md`'s infra gap #1). Insights are generated on-demand — when a report is viewed, or the Action Center loads — not on a cron. Real limitation: an insight only appears after someone looks at the relevant report, not continuously in the background. Deliberate scope call per the spec's own "don't build a huge automation system yet."

**PDF export**: no PDF library exists anywhere in the project, and a server-side renderer (Puppeteer etc.) is a heavy dependency for a free-tier host. Implemented as a zero-dependency print popup (`frontend/src/utils/printReport.ts`) — copies the app's own compiled `<link rel="stylesheet">` tags into a blank popup window, writes the report's rendered markup into it, calls `window.print()` ("Save as PDF"). CSV export follows the existing `toCsv()` pattern exactly, new `report-csv.util.ts` flattens each report type into `{Metric, Current, Previous, Change %}` rows.

## Frontend

`frontend/src/module/intelligence/`: `IntelligencePage.tsx` (Dashboard/Reports tabs, feature-gated with the same `EmptyState`+`Lock` pattern as `LiveTrackingMap`), `IntelligenceDashboard.tsx`, `ReportGenerator.tsx` (type/entity/period/compare → business/customer/agent report), `BusinessReportView.tsx`/`CustomerReportView.tsx`/`AgentReportView.tsx`, shared `MetricTile.tsx` (renders a `MetricComparison` — direction-aware color, handles `insufficient_data`/zero-baseline "New" states), `InsightsList.tsx`. New nav item (`requiresFeature: "intelligencePro"`). `ActionCenter.tsx` extended with a 4th "Insights" card (dismiss/mark-actioned buttons, links to the related customer/agent page) — only rendered when the agency has `intelligencePro`.

## Verification

- Backend: `tsc --noEmit` clean, `nest build` clean, existing Jest suite (6 tests) still passes, `eslint --fix` clean.
- Frontend: `tsc --noEmit` clean, `eslint --fix` clean.
- **Live boot test against the real dev DB** (`purticylinder_dev`, via the DNS-over-HTTPS workaround — see `[[technique-dns-over-https-sandbox]]` memory) — this is what caught two real bugs neither `tsc` nor `nest build` could see:
  1. `AnalyticsModule` never exported `AnalyticsService` (pre-existing gap, not introduced this session) — `IntelligenceReportService` injecting it would have thrown `UnknownDependenciesException` at runtime. Fixed by adding `exports: [AnalyticsService]`.
  2. `PerformanceTargetsModule` didn't export `PerformanceTargetsService` either — same fix.
  3. The `InsightAction` schema's `string | null` fields need explicit `@Prop({ type: String })` (see above) — fixed.
  - After these three fixes, the app reached `Nest application successfully started` with the full DI graph (including every new Intelligence Pro route) resolved against the real database. The only remaining failure was `EADDRINUSE` on port 5000 (a dev server was already running), unrelated to correctness.
- **Not done**: no live endpoint call with a real agency/token, no on-device/browser UI verification, no `intelligencePro` add-on assigned to any test agency yet. User needs to assign the add-on via the utility portal and exercise the dashboard/report generator/Action Center end to end.

## Known gaps / deliberate scope cuts

- No cron — insights are generated on-demand only (see above).
- Business report's "cylinders ordered" comparison, when `compare=false` is requested, still computes off `AnalyticsService.getPeriodComparison`'s current-period figure (that call always runs — cheap, same query either way) rather than a separate code path.
- Inactivity/agency-wide "last order date" aggregation (`getCustomerLastOrderDates`) is an unbounded per-agency scan — fine at small-agency scale (matches the rest of the codebase's assumption), would need revisiting if a single agency's customer base grows very large.
- No `whatsappNotifications`-style webhook/status tracking equivalent needed here — Intelligence Pro has no external service dependency at all, unlike Communication Pro.
