# day-close module: CONTEXT

_Keep this to 80 lines or fewer. Update it before a task counts as done._

## Purpose

Collecting the cash agents hold, and closing the business day. One amount per agent, no count of notes.

## Key files

- `day-close.service.ts`: submit, settle, close, lists
- `schemas/agent-handover.schema.ts`: one handover per agent (`submitted`, then `settled`)
- `schemas/business-day.schema.ts`: one row per agency and day, with totals
- `orders/services/agent-cash.service.ts`: how much cash each agent still holds, from orders and udhar

## Invariants and gotchas

- Expected cash comes from recorded payments. The agent's own amount is shown beside it, never used as it.
- The admin sends back the expected amount they saw. If it moved, settling is refused (`HANDOVER_AMOUNT_CHANGED`).
- Settling marks payments counted and adds to the day's totals, all in one transaction.
- Days are Indian calendar days (`india-date.util.ts`), whatever the server's time zone.
- Closing never blocks a delivery. Cash counted after closing goes to the next day.
- Today can close only when no agent holds cash. An earlier day can always close. A closed day can't be reopened.
- Empties are not part of this. The agent returns them on My Truck or End of day; the admin only sees them. Handovers from before 2027 can still hold `empties` and notes.
- A disabled agent still shows while they hold cash.
- `udharTaken` per agent is only for the owner to check; it never changes an amount. `notTold` means the app's message can't have reached the customer.
- An agent's second submission replaces the one still waiting.

## Gates

- Every plan. Admin only, except `/day-close/mine` for the agent.

## Open items

- The real screens have not been used against a real database; the cash queries have (rolled back).

## Change history

| Date       | Change                                                 | Ref                         |
| ---------- | ------------------------------------------------------ | --------------------------- |
| 2026-12-20 | Created                                                | D-7, `ui-spec.md` section 5 |
| 2027-01-02 | One amount instead of notes, empties left to the agent | `simple-day-close`          |
| 2027-01-02 | Lists from whom each agent took udhar                  | `no-phone`                  |
