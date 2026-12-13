# <module> module: CONTEXT
_Keep this to 80 lines or fewer. Create it the first time a big module is touched after 2026-12, and update it before a task counts as done._

## Purpose
One or two lines on what this module owns.

## Key files
- `…service.ts`: business rules
- `repositories/…`: persistence (the only place Mongoose is used)
- `…controller.ts`: routes and role guards

## Invariants and gotchas
- Rules that must not break, e.g. "every by-id read calls assertSameAgency" or "inventory is set atomically by the repo".

## Gates
- Plan features and limits checked here (mirrors `featureGating.md`).

## Open items
- …

## Change history
| Date | Change | Ref |
|---|---|---|
