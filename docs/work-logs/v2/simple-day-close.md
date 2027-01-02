# Simpler day close (branch `v2/simple-day-close`)
- Nobody counts notes any more. Day close lists each agent with the cash they hold and one button, **Collect ₹X**. The amount is filled in. A reason is asked only when the amount is different.
- When no agent holds cash the day can be closed, as before.
- The agent's End of day page: the amount is filled in, one button, **Hand over ₹X**. The owner can also collect without it.
- Empties are the agent's job. Day close no longer takes them; the owner sees what is on each truck. End of day shows the agent their empties with the same Return Empties button as My Truck.
- API: `POST /day-close/settle` takes `receivedCash` (was `notes`, `empties`, `warehouseId`), `POST /day-close/mine` takes `amount` (was `notes`).
- Kept: expected cash comes from the payments, a payment arriving meanwhile is refused (`HANDOVER_AMOUNT_CHANGED`), everything in one transaction.
- Old handovers keep their notes and empties in the database; earlier days still show those empties. No script needed.
