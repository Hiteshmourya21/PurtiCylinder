# Agents complete orders (branch `v2/agent-complete`)
- Settings, Orders: only the office completes (default), the agent asks, or the agent completes.
- For fully and part-delivered orders. A part-delivered one is billed for what was given and needs a reason.
- Cylinders not given always stay on the agent's truck as spare, until Return Filled or another order.
- Money still owed: the agent takes it now (it counts as their cash at day close) or it goes to udhar. The udhar limit still stops it, without telling the agent the balance.
- With approval, money taken is recorded at once and only the closing waits. The owner sees the request on Today and on the order, with Complete and Reject.
- A pending request on a part-delivered order sets `restNotNeeded`, so the agent can start the next delivery.
