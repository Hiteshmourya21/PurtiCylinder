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
- Empties collected on delivery: never more than the customer held on record before that visit (D-21). More needs the admin to correct the count first. The agent's screen uses the same rule.
- One visit can have several payments (`payments[]`): cash, UPI, card and udhar together. Never more than the order still owes (`PAYMENT_EXCEEDS_DUE`). Only what the agent typed is recorded, udhar included. The rest stays unpaid until the agency completes the order and chooses paid or udhar (`settleDue`).
- Cylinders handed over that earlier payments don't cover need a payment, as money or udhar (`DELIVERY_PAYMENT_REQUIRED`). Someone who paid for all on the first visit pays nothing on the second. The agent's screen has the same rule (`dueThisVisit`).
- A khata balance below zero is an advance: money the customer paid ahead. Whatever is put on udhar is taken from it first (`takeFromAdvance`), recorded as method `advance`, which is never counted as new money. It works without `udharManagement` too.
- `customerAdvance` on the order detail tells the agent the advance only, never what the customer owes.
- `restNotNeeded` is the agent's report only. It closes nothing, but frees the agent to start the next delivery.
- The truck (`filledInventory`) is a shared pool, so a return to the godown never takes more than the truck holds.
- `pendingRepaymentAmount`: payment above what the order owed, from before 2026-12-30. It goes to the customer's ledger when the order is completed.
- An order never closes with money left that no khata shows (`settleDue`): the closer records a payment, and the rest is charged to udhar. Without `udharManagement` the rest stays unpaid on the order. Cash taken this way has `handover: 'office'`, so day close never waits for it.
- Completing (either way) is refused while the customer is over their udhar limit.
- Manager actions may return `{ pending: true }`. The replay is in `manager-approvals.service.ts`, so a new argument must be added to the payload **and** the replay.
- Extra cylinders an agent loads (`extraLoad`) are truck stock only: loading them never changes `quantity`, `originQuantity` or the bill. Loading the order alone is always allowed, whatever the setting or request says.
- Extra cylinders the customer takes at the door do go on the bill, at the quoted price (`addExtra`). Needs the agency setting `agentsCanSellExtra` (off by default, every plan), a size that is on the order, and spare stock that no loaded order needs. The payment rules then use the new bill.
- A loaded order can need more than the truck has. Pickup takes `fromGodown` (omitted: the whole order) and the rest is spare truck stock or comes later through `loadMore`, never more than the shortage. So never assume a loaded order's cylinders are all on the truck: use `spareOnTruck` with `listLoadedQuantities`.
- `reportFailedVisit`: nobody took the cylinders. The order goes back to `pickedup` (also after a part delivery), the cylinders stay on the truck, and `failedVisit.waiting` blocks the agent until the agency answers: `allowAnotherVisit`, another agent, cancel, or `completePartial`.
- So a part-delivered order can be `pickedup`, `assigned` or `in-transit`. Ask `hasDeliveredAny`, never the status alone.
- Cancelling a loaded order: `returnToWarehouse: false` leaves the cylinders on the truck. Omitted means back in the godown, as before.
- Giving a loaded or part-delivered order to another agent moves **no stock**: the first agent keeps the cylinders as spare and returns them, the new one loads `quantity` from the godown. Payments keep their own `collectedBy`.
- `cancelByCustomer`: until the order is loaded, unless `customersCanCancel` is false. Loading, assigning and cancelling each check the order again inside their own write, so only one of them wins.
- `completeByAgent`: the agency setting `agentCompleteMode` (`off` by default). `allowed`: the agent closes their own delivered or part-delivered order through the same `closeDelivered` / `closePartial` as the office. Cash is theirs to hand over (`handover: null`), and cylinders not given stay on the truck. `approval`: `completionRequest` is set and money taken is recorded at once. The office approves by completing the order the usual way, or calls `rejectCompletion`. Delivering more clears the request.
- `loadTruck` loads several assigned orders of one godown in one transaction, and tops up that godown's loaded orders. All or nothing: if one order changed, nothing moves. Every chosen order becomes `pickedup`, even with too few cylinders. Anything over the need follows `extraLoadMode`. The frontend's `planLoad` uses the same rule.
- An agent can return only spare filled cylinders: on the truck, minus what loaded orders still need.
- `takeOrder`: an agent takes a pending order when the agency setting `agentsCanTakeOrders` is on (off by default, every plan). `assignIfPending` does it in one database step, so only one agent gets it. The agent can't give it back; the owner reassigns.
- Extra-load events are hidden from customers (`INTERNAL_EVENT_TYPES`).
- Never send `deliveryOtp` to an agent, to a manager without `viewDeliveryOtp`, or on the dispatch board.
- Payments carry `collectedBy` (who took the money, even if the order moves to another agent) and `handover` (null until counted). Append them with the repository's `addPayment`, never by saving the whole array: two payments at once would lose one.
- `AgentCashService` is the only reader of uncounted cash. `DispatchBoardService` builds the board in one request.
- `RefillDueService` lists customers whose usual gap between orders has passed. It reads completed orders in one aggregation, never one query per customer.
- `rating` (`OrderRatingService`) is the customer's opinion. A delivery agent never gets it, in any response.
- Delivering is limited to 10 tries per order in 15 minutes (`LimitDeliveryOtp`), so the 4-digit OTP can't be guessed.
- A GST invoice (`TaxInvoiceService`) is issued inside the completion transaction, so its number has no gap. No GST setup or no rate for a size: no invoice, and the order still completes. Issued invoices are never changed; the page is drawn on demand.

## Gates
- GST invoices: every plan, off until the agency adds `config.gst`.
- Orders, completing a part delivery, cancelling and extra cylinders: every plan. Extra loading also follows the agency setting `extraLoadMode` (`off` by default). Slots and priority: `deliveryPro`. Manager approval: `managingPro`.

## Open items
- Extra-load requests notify admins only, not managers who hold `approveExtraLoad`.

## Change history
| Date | Change | Ref |
|---|---|---|
| 2026-12-20 | Complete a part-delivered order; cancel takes a reason and refuses part-delivered orders | D-9 |
| 2026-12-20 | Extra cylinders: setting, request and approval, return of spare filled stock | D-8 |
| 2026-12-22 | Empties at delivery limited strictly to the record | D-21 |
| 2026-12-20 | Cylinders just delivered no longer count as empties to collect; delivery counts must be whole and not negative | user test |
| 2026-12-20 | Cash is tracked per collector until counted; dispatch board; manager order filters; search by order number | D-7 |
| 2026-12-22 | GST tax invoices: number series, CGST/SGST or IGST, frozen at issue | V2-14 |
| 2026-12-22 | Refill due list | V2-04 |
| 2026-12-22 | Limit on OTP tries | V2-26 |
| 2026-12-22 | Customer rating after delivery | V2-18 |
| 2026-12-22 | Payment required when cylinders are handed over | V2-21 |
| 2026-12-30 | Agents complete orders themselves, or ask to (setting) | user ask |
| 2026-12-30 | Load truck for several orders at once | user ask |
| 2026-12-30 | Customer cancels until loading; agency phone for customers | user ask |
| 2026-12-30 | Move a loaded order to another agent | user ask |
| 2026-12-30 | "Could not deliver" | user ask |
| 2026-12-30 | Start an order from cylinders on the truck; load the rest later | user ask |
| 2026-12-30 | Extra cylinders at the door go on the order's bill | user ask |
| 2026-12-30 | Several payments at once, paying ahead, advance used before udhar | user ask |
| 2026-12-29 | Agents can take an unassigned order (setting) | user ask |
| 2026-12-23 | Closing settles what is left: paid now, or moved to udhar | user ask |
