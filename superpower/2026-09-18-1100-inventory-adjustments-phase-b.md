# Delivery Pro — manual inventory adjustment, Phase B (2026-09-18)

Second phase of the user's 55-section expansion spec (see `superpower/2026-09-18-1000-attendance-sessions-phase-a.md` for Phase A and the spec's own context/boundaries). Phase B: admin manual correction of a delivery agent's truck inventory or a customer's home inventory, with an optional warehouse offset and a full audit trail — built, verified, reported back before starting Phase C, same incremental pattern as Phase A.

## What changed

**New `InventoryAdjustment` collection**, not reused from `FactoryMovement` — confirmed by reading `warehouses.service.ts` before building anything: `FactoryMovement.warehouseId` is required and the whole model is warehouse-scoped, but this feature's primary subject is a *User* (agent or customer), with a warehouse only optionally involved as the offsetting side of a transfer. `CylinderTransaction` (the other existing movement-adjacent schema) was also checked and ruled out — its `from`/`to` are both required real `User` refs, which doesn't fit a pure correction with no counterparty. Before this, `UsersService.setInventory` had **zero audit trail anywhere it was called** — this is the first.

**`InventoryAdjustmentsService.adjust`** — new `backend/src/modules/inventory-adjustments/`, gated behind the existing `deliveryPro` add-on (no new feature key). Validates the target is a delivery agent or customer, computes before/delta/after per cylinder type (rejecting a negative delta that would take stock below zero, mirroring `WarehousesService.adjustStock`'s own `INSUFFICIENT_STOCK` check), writes through `UsersService.setInventory` (never a direct `$inc`), and — only when the admin opts in via "Adjust warehouse inventory" — offsets the warehouse in the opposite direction through the existing `WarehousesService.recordMovement` choke point (`FactoryMovementType.MANUAL_ADJUSTMENT`). Both writes plus the `InventoryAdjustment` audit record happen inside one `UnitOfWork.runInTransaction`, so a failure partway through never leaves the target's inventory and the warehouse's inconsistent with each other.

**Frontend**: `InventoryAdjustmentDialog.tsx` — reuses the existing `CylinderQuantityFields` component (already supported `allowNegative` + `hintFor`, built once for exactly this kind of signed-delta form) for the delta inputs, a Filled/Empty tab switch, a live Current/Adjustment/Result preview table, the confirmation warning the spec asked for, and the warehouse-checkbox/select. Wired into `DeliveryAgentDetail.tsx`'s Truck Inventory card and `CustomerDetail.tsx`'s Cylinders at Home card (both gated on `deliveryPro`), plus a new `InventoryAdjustmentHistory.tsx` list on both pages.

## A real design tension, resolved

`CustomerDetail.tsx` had an existing, deliberate comment: "A customer's own cylinders are never split filled/empty in any UI — that distinction only matters for warehouse/truck stock the agency actually manages," and the page only ever shows the *sum*. The new adjustment dialog does operate on the underlying filled/empty split (both fields genuinely exist on `User` regardless of role, and an admin correcting a real discrepancy needs to know which bucket is wrong). Resolved by leaving the read-only summary display exactly as it was and adding a comment explaining the dialog is a separate, more granular tool — not changing the established display convention to match a new admin feature's needs.

## Verification

- Backend: `tsc --noEmit`, `nest build`, `eslint --fix` clean. New Jest coverage: 6 tests (`inventory-adjustments.service.spec.ts`) covering positive-delta application with correct before/delta/after recording, negative-delta rejection below zero, warehouse-required validation, correct opposite-direction warehouse movement, invalid target-role rejection, and the `deliveryPro` gate — full backend suite now 25 tests, all passing.
- Frontend: `tsc --noEmit`, `eslint --fix` clean.
- **Live boot against the real dev DB** again (DNS-over-HTTPS, alternate port) — clean start, `InventoryAdjustmentsController`'s two routes mapped, no schema/DI errors.
- **Not verified**: no live endpoint call with a real agency/token, no browser walkthrough of the dialog/confirmation flow/warehouse offset.

## Known gaps / deliberate scope cuts (Phase B)

- No dedicated "all inventory adjustments across the agency" list — only the per-target history on the agent/customer detail page. The spec's §18 said "the existing inventory movement page should be able to show these adjustments... extend it if it can support this cleanly, don't create a duplicate audit collection unnecessarily" — a genuinely separate collection turned out to be the correct call (see above), so an agency-wide adjustments view, if wanted later, is a new list endpoint away, not a schema change.
- Filled/empty is a per-cylinder-type independent adjustment; there's no single "adjust the combined total" shortcut for a customer, even though their own read-only summary only ever shows the sum.

## Next

Phase C (delivery operations: order reassignment with reason + history, smart-assignment attendance/workload-aware scoring, delivery exception center, SLA-disabled / priority-none / explicit-expected-delivery-date semantics) is next per the user's own phase order — not started this session.
