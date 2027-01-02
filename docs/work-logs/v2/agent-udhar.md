# Agents collect udhar (branch `v2/agent-udhar`)
- My Truck: **Collect udhar**. Customers who owe, the most first, with the amount. Pick one, enter the amount (filled in with all of it), choose Cash, UPI (shows the agency's QR) or Card.
- It counts at once. The customer gets a message with the amount, the agent's name and the new balance. No approval: the customer may have no phone at hand, and the message shows a wrong amount.
- Never more than the customer owes (`MORE_THAN_UDHAR`), checked in the transaction.
- `LedgerEntry.collectedBy` is the agent, `handover` the day-close count. `AgentCashService` adds uncounted udhar cash to order cash, and settling marks both in one transaction. So "Cash with you", day close, cash in hand on the agent's page and account deletion all include it.
- `collectedOn` keeps `total` (orders) and `udhar` apart: the daily email already has its own udhar line, and Expenses its own sum. Nothing is counted twice.
- New setting "Collect udhar" (`agentsCanCollectUdhar`), **on** by default, with a rule for one agent. The owner asked for it, and the money is always traceable.
- Money history shows it with the agent's name and the method.
- A wrong entry is corrected by the owner with Give Udhar.
