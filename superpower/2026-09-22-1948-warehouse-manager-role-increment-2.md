# Warehouse-manager role, Increment 2: 2-step-verification approval workflow, audit trail, truck-pickup UI

## Context

Increment 1 (see `2026-09-22-0100-warehouse-manager-role-increment-1.md`) shipped the manager role/warehouse-scoping/13-permission allow-deny gate. `requiresApproval` was stored on every permission but inert. This round builds the two pieces the user explicitly deferred: the 2-step-verification approval workflow itself, and the manager audit trail — which the user called "the main focus" of the whole feature ("admin need to see what he is doing or had done to suspect any unusual behaviour"). Also closes the truck-inventory pickup-confirmation UI gap (the backend endpoint, `OrdersService.confirmPickup`, already existed from Increment 1 — this round adds the frontend surface and layers the approval workflow on top of it).

## Design

### The defer/replay split

A manager's gated action can now, per-permission, either run immediately (current behavior) or get deferred to a `PendingManagerAction` row awaiting an admin decision, replayed on approve. Splitting "defer" from "replay" into two collaborating NestJS modules turned out to be load-bearing, not just tidy:

- **`ManagerActionsModule`** (new) — owns `PendingManagerAction`/`AuditLogEntry` create/read/decide primitives (`PendingManagerActionsService`, `AuditLogService`). Every gated service (`UsersService`, and through it `OrdersService`/`WarehousesService`/`InventoryAdjustmentsService`, all of which already inject `UsersService`) can enqueue through here.
- **`ManagerApprovalsModule`** (new) — owns the "replay on approve" dispatch table (`ManagerApprovalsService`) plus the admin-facing REST surface (`ManagerApprovalsController`). Imports `ManagerActionsModule` + `UsersModule` + `OrdersModule` + `WarehousesModule` + `InventoryAdjustmentsModule` all at once — the only module that does.

This split exists specifically to avoid a circular module dependency: `UsersModule` has to import `ManagerActionsModule` (since `UsersService.update` is itself one of the ~10 gated call sites and needs `PendingManagerActionsService`/`AuditLogService` injected), but the replay logic needs to call back into `OrdersService`/`WarehousesService`/`InventoryAdjustmentsService`/`UsersService` — if that lived in the same module `UsersModule` depends on, it'd cycle. `ManagerApprovalsModule` is a new top-level consumer that nothing else imports, so it can safely depend on everything.

### A real circular-dependency bug hit and fixed during this build

The first cut had `ManagerActionsModule` import `NotificationsModule` too (to notify admins the moment a manager submits a request). Boot immediately failed:

```
Nest cannot create the RealtimeModule instance.
The module at index [1] of the RealtimeModule "imports" array is undefined.
Scope [AppModule -> AuthModule -> UsersModule -> ManagerActionsModule -> NotificationsModule]
```

Root cause: `NotificationsModule` imports `RealtimeModule`, which itself imports `UsersModule` (for the socket gateway's JWT auth) — so `UsersModule → ManagerActionsModule → NotificationsModule → RealtimeModule → UsersModule` is a genuine 4-hop cycle, not a JS module-eval quirk `forwardRef()` could paper over without touching the pre-existing, working realtime subsystem. Rather than touch `RealtimeModule`/`NotificationsModule` (out of scope, risky), the fix cuts the cycle at the edge this round introduced: `ManagerActionsModule` never imports `NotificationsModule` at all. Concretely:

- **Enqueue (submit) never sends a push notification.** The request surfaces via the Action Center's "Manager Approvals" card the next time an admin loads/refetches it — same as every other Action Center queue (low stock, needs-assignment, etc.), all of which are poll/refetch-driven too, not push-driven.
- **Decide (approve/reject) still sends a notification to the manager** — `ManagerApprovalsModule` safely imports `NotificationsModule` directly (nothing in its own dependency chain imports `ManagerApprovalsModule` back, so no cycle), and `ManagerApprovalsService` injects `NotificationsService` itself.

Documented inline on `PendingManagerActionsService` and `ManagerActionsModule` so a future session doesn't "fix" this by re-adding the import.

### Replay semantics — attribution, not admin-as-actor

Every one of the ~10 gated methods (`OrdersService.placeOrder/assignDeliveryAgent/confirmPickup/verifyAdmin/cancel`, `WarehousesService.transferStock/recordFactoryMovement/manualAdjustment`, `InventoryAdjustmentsService.adjust`, `UsersService.update`) gained a `bypassApprovalGate` trailing param (default `false`, additive, no existing caller needs to pass it). On replay, `ManagerApprovalsService` reconstructs the ORIGINAL manager's `AuthenticatedUser` (from the stored `manager` id) and calls the method with that actor + `bypassApprovalGate: true` — never with the deciding admin as actor. Two reasons:

1. **Attribution stays accurate.** `OrderEvent.actorId`, `FactoryMovement.recordedBy`, `InventoryAdjustment.performedBy` all end up correctly showing the manager did this, not the admin who approved it — live-verified: a manager-submitted, admin-approved order cancellation shows `"actor":{"name":"Test Manager","role":"manager"}` in the order's own activity timeline.
2. **The permission is re-checked for real, not bypassed.** `assertManagerAllowed` still runs against the reconstructed manager actor. If the admin revoked the permission between submission and decision, approval now fails loudly (a `403`) rather than silently succeeding — a deliberate safety property, not an oversight.

For `ADJUST_WAREHOUSE_INVENTORY`, which covers three distinct underlying methods (`transferStock`/`recordFactoryMovement`/`manualAdjustment`), the enqueued `payload` carries a `warehouseActionType` discriminator so the replay dispatcher knows which of the three to call.

### Audit trail — append-only, manager-only

`AuditLogEntry` is deliberately append-only (a new row per lifecycle event — submitted-and-ran / submitted-and-deferred / later-approved / later-rejected — never a row mutated in place) so the full history of a request, including who decided it and when, stays visible. Deliberately scoped to `Role.MANAGER` actors only — admin's own actions aren't audited here, matching the user's explicit framing ("what a manager did," not a general admin activity log). Surfaced as a new `/admin/managers/[id]` detail page (closing the "no manager detail page yet" gap Increment 1 left open) — a table of every audit entry for that manager, each row linking back to its order/user where applicable.

### Frontend: the `{pending: true}` response shape

Every one of the ~10 backend call sites can now return `{ pending: true, pendingActionId }` instead of its normal result when a manager's action defers. This is a real, if narrow, blast radius on the frontend: `usePlaceOrderApi`/`useAssignDeliveryAgentApi`/`useCancelOrderApi`/`useVerifyAdminOrderApi`/`useConfirmPickupApi` (orders) and `useUpdateUserApi` (users) all had their TanStack Query result types widened to `T | PendingManagerActionResult`, and every `onSuccess` handler at their ~7 call sites (`OrderDetail.tsx`, `OrdersTable.tsx`, `AssignAgentDialog.tsx`, `PlaceOrderDialog.tsx`, `ActionCenter.tsx`, `ProfileEditForm.tsx`) now branches on a new `isPendingManagerAction()` type guard (`utils/format.ts`) to show "Submitted for admin approval." instead of a false-positive success toast ("Order cancelled.") when the action actually just got queued.

### New UI surfaces

- **Action Center, admin-only "Manager Approvals" card** — the pending queue, inline Approve/Reject (reject opens an inline optional-reason textarea). Grid column count now computed from how many optional cards are showing (Intelligence/Manager Approvals/My Requests) rather than a single Intelligence-only ternary.
- **Action Center, manager-only "My Requests Awaiting Approval" card** — a manager's own view of what's still pending, via the new `GET /manager-actions/mine` route. Deliberately excluded from the page's `totalActions` badge count — a manager waiting on someone else isn't the same "needs YOUR attention" signal the badge represents.
- **`/admin/managers/[id]`** (new route + `ManagerDetail.tsx`) — permission summary (chips, "needs approval" annotated), the Audit Trail table, and an Edit button reusing Increment 1's `EditTenantUserDialog`. `ManagersTable.tsx` rows now link here instead of being edit-only.
- **`ConfirmPickupDialog.tsx`** on `OrderDetail.tsx` — the truck-pickup-confirmation UI, gated on `managingPro` + order status past pending/assigned/cancelled + not already confirmed (checked via the order's own activity feed for a `pickup_confirmed` event). Seeds quantities from `order.originQuantity`, calls the (now also approval-gated) `confirmPickup` endpoint.

## Deliberate scope cuts

- **No push notification when a manager submits a request** — see the circular-dependency section above. The request is still fully visible/actionable via the Action Center card; this only affects the proactive nudge.
- **`SET_PRIORITY`/`SET_EXPECTED_DELIVERY`/`VIEW_DELIVERY_OTP` never enqueue on their own.** The first two are sub-flags folded into the `assignDeliveryAgent` call's single defer decision (if EITHER sub-permission or the primary assign/reassign permission requires approval, the whole call defers together — no partial-apply). `VIEW_DELIVERY_OTP` is a read-time visibility toggle, not an action; "approving" a past read has no coherent meaning in this model, so it stays allow/deny only, same as before.
- **Delivery slots (the user's other Increment 3 pick)** not started this round.

## Verification

- Backend: `tsc --noEmit` clean, `eslint` clean. New Jest coverage: `UsersService.managerActionRequiresApproval`/the `update()` deferral-and-bypass paths (4 new tests) and `ManagerApprovalsService`'s replay dispatch — cancelOrder, the ADJUST_WAREHOUSE_INVENTORY transfer sub-variant, editProfile, reject, and the already-decided guard (5 new tests). Full backend suite: **102/102 passing** (was 92).
- Frontend: `tsc --noEmit` clean (required a `next typegen` pass to pick up the new `/admin/managers/[id]` route type), `eslint --fix` clean.
- **Live-booted and live-verified end to end** (DNS-over-HTTPS workaround, port 5099): confirmed the circular-DI fix actually resolves at runtime (clean boot, all new routes mapped: `GET /manager-actions`, `GET /manager-actions/mine`, `PATCH /manager-actions/:id/approve`, `PATCH /manager-actions/:id/reject`, `GET /audit-log`). Flipped `cancelOrder.requiresApproval` on for a real test manager, then:
  - Manager cancels a real order → `{"pending":true,"pendingActionId":"..."}`, order stays `pending` (not cancelled).
  - Admin's `GET /manager-actions` shows the request; `GET /audit-log` shows a `pending_approval` row.
  - Admin approves → order flips to `cancelled`, its own activity log correctly attributes the cancellation to the manager (not the approving admin); audit log now shows `pending_approval` → `completed` (from the replayed `cancel()` call itself) → `approved` (from the decision) — three rows, exactly the append-only lifecycle the design intended.
  - `GET /manager-actions` (pending-only) now empty; manager's own `GET /manager-actions/mine` shows the same request as `approved`.
  - A manager hitting `PATCH /manager-actions/:id/approve` directly → `403` (route is admin-only, confirmed not just documented).
- **Not verified**: no browser walkthrough of the new Action Center cards, the manager detail page, or `ConfirmPickupDialog` — reasoning and API contracts were verified live via curl, not the actual rendered UI/interactions. A browser walkthrough was attempted: booted an isolated backend on port 5099 (as with every other live-verification pass this session) and tried an isolated frontend dev server on port 3099 pointed at it — Next.js refused ("Another next dev server is already running", pointing at the user's own dev server on port 3000/PID 11144) since both share the same project directory's `.next` lockfile regardless of port. Rather than touch the user's live dev session (unknown backend state on their port 5000, and forcibly stopping their server to free the lockfile would be destructive), the attempt was abandoned and cleaned up (test backend killed, browser tab closed) without altering anything of the user's.

## Next

Delivery slots (Increment 3) is the only item left from the user's original two-item pick this round. Also worth surfacing to the user: the "no push notification on manager submission" scope cut, in case it matters enough to revisit (would need either touching `RealtimeModule`'s existing `UsersModule` dependency with `forwardRef()`, or a different notification-delivery path that doesn't route through `NotificationsModule`).
