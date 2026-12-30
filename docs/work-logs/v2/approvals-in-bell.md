# Approvals in the bell (branch `v2/approvals-in-bell`)
- `GET /approvals` (new `approvals` module): what waits for the caller's own answer, newest first, `{ data: [{ ref, kind, requestedAt, subject }], total }`. Read from the requests themselves, so it can't disagree with Today or go stale. Nothing is decided here; the buttons use each request's own endpoint.
- Owner: completion, extra load, delivery slot, faulty cylinder, manager's request, cash handover. Manager: only what their permissions allow, never cash, money back or managers' requests. Customer: empties pickup. Agent: nothing waits for an agent, so nothing changed for them.
- `Notification.requestRef` (`<kind>:<id>`) ties a message to its request. `GET /notifications` and `/unread-count` take `exceptPending=true` (the bell uses it) to leave out what is on top. Without it they answer as before. Old messages have no ref and stay in the list below.
- `ApprovalsService` registers itself with `NotificationsService` (`usePendingRequests`), because it depends on modules that depend on notifications.
- `Order.extraLoad.requestedAt` is new; older requests use `updatedAt`.
- Two answers at the same moment: pickups, managers' requests and extra load now claim the request first. A manager's request goes back to pending if doing it fails.
- At most 100 per kind are read, and 20 are shown in the bell; the rest are on Today.
- A new kind of request: add it to `ApprovalKind`, set `requestRef` where the message is created, add a source in `ApprovalsService` and a row in `OfficeApprovals.tsx`.
