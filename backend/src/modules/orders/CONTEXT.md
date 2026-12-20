# orders module: CONTEXT
_Keep this to 80 lines or fewer. Update it before a task counts as done._

## Purpose
Owns the order lifecycle from placement to completion: assignment, pickup, delivery with OTP, payment on the order, verification, and the order event log.

## Key files
- `orders.service.ts`: business rules
- `repositories/order.repository.mongoose.ts`: persistence (the only place Mongoose is used)
- `orders.controller.ts`: routes and role guards
- `schemas/order-event.schema.ts`: timeline event types. Labels live in the frontend, one map per portal.

## Invariants and gotchas
- Every by-id read goes through `findByIdScopedOrThrow` (agency check).
- `quantity` is what is **still to deliver**; `originQuantity` is the order's billed quantity. Reports, targets, invoices and exports read `originQuantity`.
- On a short completion (`completePartial`), `originQuantity` and `totalAmount` become what was delivered. The original order is kept in `closedShort`.
- A part-delivered order can't be cancelled (`ORDER_PARTLY_DELIVERED`); it is closed with `completePartial`.
- `restNotNeeded` is the agent's report only. It closes nothing, but frees the agent to start the next delivery.
- The truck (`filledInventory`) is a shared pool, so a return to the godown never takes more than the truck holds.
- Payment above what the order owes waits in `pendingRepaymentAmount` until the order is completed, then goes to the customer's ledger.
- Completing (either way) is refused while the customer is over their udhar limit.
- Manager actions may return `{ pending: true }`. The replay is in `manager-approvals.service.ts`, so a new argument must be added to the payload **and** the replay.
- Never send `deliveryOtp` to an agent.

## Gates
- Orders, completing a part delivery and cancelling: every plan. Slots and priority: `deliveryPro`. Manager approval: `managingPro`.

## Open items
- Loading extra cylinders (D-8).

## Change history
| Date | Change | Ref |
|---|---|---|
| 2026-12-20 | Complete a part-delivered order; cancel takes a reason and refuses part-delivered orders | D-9 |
