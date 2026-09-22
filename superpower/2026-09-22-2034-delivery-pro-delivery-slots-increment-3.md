# Delivery Pro: delivery slots (Increment 3 of the warehouse-manager round)

## Context

Final piece of the round that started with "plan for next set of improvements" — the user picked Warehouse-manager role & permissions (Increments 1–2, see the two prior writeups) and Delivery Pro delivery slots (this one), plus two smaller asks already shipped in Increment 1 (login UX, location lock). Original spec, verbatim: "I want something like scheduling delivery — this will be proposed by the customer but confirmed or adjusted by admin himself or manager if allowed."

## Design

### One deadline field, not two

The plan sketch (written before this increment started) called this out explicitly: don't invent a second "confirmed window" field alongside the pre-existing `Order.expectedDeliveryBy` (an admin-entered explicit deadline that Phase C's SLA/priority work already built and that `assignDeliveryAgent` already reads). This increment holds to that:

- `Order.requestedSlot: { windowStart, windowEnd } | null` — the customer's proposal, set once at placement, never edited by the customer afterward.
- `Order.slotConfirmedAt: Date | null` — set the moment admin/manager acts on it.
- Confirming (or adjusting) a slot just **sets `expectedDeliveryBy` to the resolved window's end** — nothing else. Whether it counts as "confirmed as requested" or "adjusted" isn't its own stored field; it's derived by comparing `expectedDeliveryBy` to `requestedSlot.windowEnd` (backend: `wasAdjusted` computed inline in `OrdersService.confirmSlot`; frontend: the same comparison in `OrderDetail.tsx`'s slot card).

The payoff showed up in live verification: confirming a slot on a still-pending order, then assigning it to a delivery agent with no `expectedDeliveryBy` override in the assign call, picked up the confirmed deadline automatically — `assignDeliveryAgent`'s existing `resolvedExpectedDeliveryBy = expectedDeliveryBy ?? order.expectedDeliveryBy ?? null` fallback needed zero changes to make this work.

### Fits the existing manager-permission/approval-workflow machinery exactly

A 14th `ManagerPermissionKey` — `CONFIRM_DELIVERY_SLOT = 'confirmDeliverySlot'` — slots into everything Increment 2 built with no new machinery: `assertManagerAllowed`/`managerActionRequiresApproval`/`enqueueManagerAction`/`recordManagerAudit` all Just Work, and `ManagerApprovalsService`'s replay dispatch gained one more `case`. This is the clearest evidence the Increment 1/2 architecture was built at the right level of abstraction — a brand-new gated action needed a controller route, a service method, and one switch case, not a parallel system.

### Gating: `deliveryPro`, not a new feature key

Requesting a slot at placement is gated behind `deliveryPro` (`OrdersService.assertDeliveryProEnabled`, only checked when `dto.requestedSlot` is actually provided — an agency without Delivery Pro can still place plain orders). Confirming/adjusting doesn't need its own gate beyond the existing manager-permission check, since a manager account itself requires `managingPro`, and the slot only exists on the order if it was created under `deliveryPro`. Matches the Phase C precedent (SLA/priority are also `deliveryPro` extensions, no new feature key) — see `featureGating.md`.

## Backend

- `RequestedSlot` nested schema class (`{windowStart, windowEnd}`, own `@Schema()` per backend.md §12 item 4) + `Order.requestedSlot`/`slotConfirmedAt` fields.
- `OrderEventType.SLOT_CONFIRMED` — logged with `metadata: {windowStart, windowEnd, adjusted}` and a note distinguishing "confirmed" vs "adjusted".
- `PlaceOrderDto.requestedSlot?: RequestedSlotDto` (nested, `@ValidateNested`/`@Type`, ISO datetime strings) — validated (`windowEnd > windowStart`, throws `INVALID_DELIVERY_SLOT`) and gated on `deliveryPro` in `OrdersService.placeOrder`.
- New `OrdersService.confirmSlot(agencyId, orderId, actor, windowStart?, windowEnd?, bypassApprovalGate?)` — `PATCH /orders/:id/confirm-slot` (`ConfirmSlotDto`, both fields optional: omit both to accept as-is). Same allow/deny → defer-if-`requiresApproval` → execute-and-audit shape as every other Increment 2 call site.
- `OrderListFilters.needsSlotConfirmation` (`GET /orders?needsSlotConfirmation=true` → `{requestedSlot: {$ne: null}, slotConfirmedAt: null}`) — the one new list filter, backing the Action Center card.
- `CreateOrderData`/repository `create()` carry `requestedSlot` through; `update()` needed no repository change (`Partial<OrderRecord>` already covers the two new fields).

## Frontend

- `Order` type gained `requestedSlot`/`slotConfirmedAt`; `OrderEventType` gained `"slot_confirmed"`; `ManagerPermissionKey`/`MANAGER_PERMISSION_KEYS`/`MANAGER_PERMISSION_LABELS` gained the 14th entry. `ManagersTable.tsx`'s permission-count badge was hardcoded `"{{count}} of 13"` — changed to derive the total from `MANAGER_PERMISSION_KEYS.length` so it can't drift again next time a permission is added.
- Consumer side: `OrderCylindersForm.tsx` gained an optional "Request a preferred delivery window" toggle (date + two time inputs), gated on `features.deliveryPro`, wired through `useUserPlaceOrderApi`'s widened payload type.
- Admin/manager side: `ConfirmSlotDialog.tsx` (new, mirrors `ConfirmPickupDialog.tsx`'s shape) — prefilled from the requested window so accepting as-is is one click, editable to adjust. Used in two places: `OrderDetail.tsx`'s new "Delivery Slot" card, and a new Action Center "Needs Slot Confirmation" card (gated on `hasDeliveryPro`, visible to both admin and manager — same visibility pattern as "Needs Assignment"). `useConfirmSlotApi` follows the `OrderOrPending` pattern from Increment 2 (`isPendingManagerAction` guard, "Submitted for admin approval." toast).

## Verification

- Backend: `tsc --noEmit` clean, `eslint --fix` clean. New Jest coverage: `orders.service.confirm-slot.spec.ts` (6 tests — confirm-as-is, adjust, no-slot-requested rejection, invalid-window rejection, manager defers when `requiresApproval`, `bypassApprovalGate` replay path). Full backend suite: **108/108 passing** (was 102).
- Frontend: `tsc --noEmit` clean, `eslint --fix` clean.
- **Live-verified end to end** against a fresh boot (DNS-over-HTTPS, port 5099):
  - Consumer places an order with a `requestedSlot` → stored correctly, `slotConfirmedAt: null`.
  - `GET /orders?needsSlotConfirmation=true` finds exactly that order (`total: 1`).
  - Admin confirms as-is (empty body) → `expectedDeliveryBy` set to the requested `windowEnd`, `slotConfirmedAt` set, `SLOT_CONFIRMED` event logged with the right actor; the needs-confirmation list drops back to `total: 0`.
  - **Assigning that order with no explicit deadline override picked up the confirmed slot's deadline automatically** (`expectedDeliveryBy` unchanged through the assign call) — confirms the "reuse the existing field" design actually pays off, not just in theory.
  - A second order: manager with `confirmDeliverySlot` + `requiresApproval: true` submits an *adjustment* (different `windowEnd`) → defers (`{pending:true}`), order untouched. Admin approves → replay correctly applies the *adjusted* window (not the originally-requested one), order event shows the **manager** as actor (not the approving admin) with `"adjusted": true`, and the audit log shows the full 3-row lifecycle (`pending_approval` → `completed` → `approved`) exactly like Increment 2's cancel-order test.
  - Error paths: confirming an order with no `requestedSlot` → `409 NO_DELIVERY_SLOT_REQUESTED`; placing an order with `windowEnd <= windowStart` → `409 INVALID_DELIVERY_SLOT`; a manager without the permission at all → `403`.
- **Not verified**: no browser walkthrough (same sandbox constraint as Increment 2 — an isolated frontend dev instance can't run alongside the user's own already-running dev server in the same project directory).

## This closes out the round

All three increments of the user's two-item pick ("Warehouse-manager role & permissions" + "Delivery Pro: delivery slots") are now done, along with the two "lastly" asks from the original spec (login UX, per-customer location lock, both shipped in Increment 1). Nothing outstanding from this specific round except an actual browser walkthrough, which the user may want to do themselves or ask for help unblocking (their own dev server would need to either point at a rebuilt backend or be restarted to pick up the backend changes — this session never touched their live servers).
