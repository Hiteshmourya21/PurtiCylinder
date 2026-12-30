# Cylinder problems
A faulty cylinder from a delivered order: swapped for free, or taken back for its price.

## Flow
`reported` (customer or office) → `assigned` (agency chose an agent, OTP made) → `done`, or `rejected` with a reason.

## Invariants
- The customer's OTP proves the visit. Only the customer and the owner ever get it from the API.
- Faulty cylinders have their own counts: `user.faultyInventory` (truck) and `warehouse.faultyStock`. They never enter filled or empty. They leave with a `faulty_out` movement.
- A swap changes nothing the customer holds and nothing on the order's bill.
- Money back is a ledger `ADJUSTMENT`, never a payment, so no cash report counts it. Only the owner can approve it.
- The agent gives only spare truck stock (`spareOnTruck`). `load` fetches what is short, and that becomes ordinary spare stock.
- Every status change goes through `updateIf`, so two people can't answer the same report.
- `problemReportDays` limits customers only. The office can always enter one.
- The note is free text about a person: it is in My Data, and `eraseForCustomer` clears it.

## History
| Date | Change | Why |
|---|---|---|
| 2026-12-30 | Created | user ask |
