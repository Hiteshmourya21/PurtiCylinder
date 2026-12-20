# day-close module: CONTEXT
_Keep this to 80 lines or fewer. Update it before a task counts as done._

## Purpose
Counting the cash (and empties) agents bring back, and closing the business day.

## Key files
- `day-close.service.ts`: submit, settle, close, lists
- `schemas/agent-handover.schema.ts`: one count per agent (`submitted`, then `settled`)
- `schemas/business-day.schema.ts`: one row per agency and day, with totals
- `util/notes.util.ts`: allowed note values. Same list in the frontend's `module/dayClose/util/notes.ts`.
- `orders/services/agent-cash.service.ts`: how much uncounted cash each agent holds

## Invariants and gotchas
- Expected cash comes from recorded payments. The agent's own count is shown beside it, never used as it.
- The admin sends back the expected amount they saw. If it moved, settling is refused (`HANDOVER_AMOUNT_CHANGED`).
- Settling marks payments counted, adds to the day's totals and moves empties, all in one transaction.
- Days are Indian calendar days (`india-date.util.ts`), whatever the server's time zone.
- Closing never blocks a delivery. Cash counted after closing goes to the next day.
- Today can close only when no agent holds cash. An earlier day can always close. A closed day can't be reopened.
- A disabled agent still shows while they hold cash.
- An agent's second submission replaces the one still waiting.

## Gates
- Every plan. Admin only, except `/day-close/mine` for the agent.

## Open items
- The real screens have not been used against a real database; the cash queries have (rolled back).

## Change history
| Date | Change | Ref |
|---|---|---|
| 2026-12-20 | Created | D-7, `ui-spec.md` section 5 |
