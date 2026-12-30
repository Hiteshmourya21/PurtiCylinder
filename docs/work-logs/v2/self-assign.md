# Agents take unassigned orders (branch `v2/self-assign`)
- Setting `agentsCanTakeOrders` (Settings, General), off by default, on every plan.
- Agent, Nearby Orders: "Take this order", with the customer's address to judge the way. My Deliveries links there when it is empty.
- `PATCH /orders/:id/take`: checks the setting, then assigns only if the order is still pending, in one database step. The second agent gets `ORDER_ALREADY_TAKEN`; a repeated tap by the same agent is harmless.
- The owner and the customer are notified. The timeline says who took it. A deadline from the order's priority is kept.
- Nearby Orders now lists only orders without an agent, as its text says. Before, the agent's own assigned orders were mixed in.
- No limit on how many orders an agent takes, and no giving back: the owner reassigns, with a reason.
- Distances need Live Tracking or Delivery Pro (unchanged). Without them the newest order is first, with the time it was placed instead of a distance (branch `v2/nearby-newest-first`).
