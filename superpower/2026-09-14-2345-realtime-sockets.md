# Real-Time Events (Sockets) — thin-event layer

**Date**: 2026-09-14

## What was being built or changed

Built the socket layer from `superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md` §D/E/F: a thin-event Socket.IO layer so that when one user's action affects another user (a different tab, device, or portal), the affected client finds out immediately instead of waiting for its next poll. Confirmed via AskUserQuestion this session: build sockets first, before mail and push notifications.

## Why it was required

REST + React Query already solves same-user staleness (invalidation on the mutating client itself). It cannot solve cross-user staleness — User B's client has no signal anything changed when User A does something, no matter how good B's own cache logic is. That's what the architecture doc scoped as the genuine reason for a socket layer, deliberately kept thin (never a second source of truth, never a second authorization system) rather than reaching for a general-purpose real-time framework.

## What was implemented

### Backend — new `RealtimeModule`
- `backend/src/modules/realtime/realtime.gateway.ts`: `RealtimeGateway`, a `@WebSocketGateway` authenticating each connection by mirroring `JwtStrategy.validate()` exactly (same secret via `configService.getOrThrow('jwt.accessSecret')`, same `usersService.findByIdOrThrow` + `isActive` check) — just invoked directly in `handleConnection()` since a socket handshake doesn't go through Passport's HTTP guard path. On success, the socket joins a `user:<id>` room. `emitToUser(userId, event)` emits to that room only.
- Rooms are per-user only, not per-agency — every current notification call site (`OrdersService.notifyAdmins`, `PickupRequestsService`, ...) already resolves individual recipients one at a time, so nothing today needs a broadcast room.
- `RealtimeEvent` shape: `{ type: NotificationType, notificationId, relatedOrder, relatedCustomer }` — thin, mirrors what a `Notification` doc already carries, never the full Order/Notification body.
- **The only service-layer change**: `NotificationsService.create()` now calls `this.realtimeGateway.emitToUser(input.recipientId, {...})` right after persisting the notification, wrapped in try/catch so a socket failure can never break notification creation. Since every notification-triggering call site (orders, pickup-requests, and any future caller) already funnels through this one method, **zero changes were needed anywhere else** — not `orders.service.ts`, not `pickup-requests.service.ts`. This is exactly the "reuse the existing choke point" design the architecture doc called for, and it mapped onto the real codebase with no friction.
- `NotificationsModule` imports `RealtimeModule`; `RealtimeModule` imports `JwtModule.register({})` + `UsersModule`, matching `AuthModule`'s own explicit-secret-per-call pattern rather than inventing a new one.
- CORS for the gateway reads `process.env.CORS_ORIGINS` directly (same logic as `configuration.ts`'s `corsOrigins` and `main.ts`'s `app.enableCors`) since `@WebSocketGateway`'s decorator options are evaluated before DI runs and can't inject `ConfigService`.
- New deps, pinned to the Nest 10 line (the project is deliberately pinned off Nest 12 — see `CLAUDE.md` §3): `@nestjs/websockets@^10.4.15`, `@nestjs/platform-socket.io@^10.4.15`, `socket.io@^4.8.1`.

### Frontend — one shared hook, three portals
- New dep: `socket.io-client@^4.8.1`.
- `frontend/src/utils/realtime/socketClient.ts`: derives the socket origin from `NEXT_PUBLIC_API_BASE_URL` (strips the trailing `/api`, since Socket.IO listens at the server root).
- `frontend/src/hooks/realtime/useRealtimeInvalidation.ts`: takes a `TokenStorage` instance (the same interface `adminTokenStorage`/`userTokenStorage`/`deliveryTokenStorage` already implement) and an `enabled` flag. Connects once enabled, and on receiving `'event'` calls `queryClient.invalidateQueries({queryKey: ["notifications"]})` always, plus `queryClient.invalidateQueries({queryKey: ["orders"]})` when `relatedOrder` is present — the exact same keys/call shape `useApiMutation`'s `invalidateKeys` already uses, so a socket event and a local mutation have identical cache effects. On the socket's `connect` event (fires on first connect **and** every reconnect) it does the same broad invalidate — the doc's "reconnect is self-healing" resync, no event log/replay needed.
- Wired into `AdminAuthWrapper.tsx`, `UserAuthWrapper.tsx`, `DeliveryAuthWrapper.tsx` (one line each: `useRealtimeInvalidation(<portal>TokenStorage, !!user)`), right next to each wrapper's existing `useThemeApi(!!user)` call. **Not** wired into `UtilityAuthWrapper.tsx` — grepped every `NotificationsService.create`/`createMany` call site and confirmed the platform-operator portal never appears as a `recipientId` anywhere.
- Existing 30s notification/order polling was left as-is — a working safety net, not something sockets need to replace; sockets just make updates near-instant on top of it.

### What was deliberately not touched
- The RN shell (`App/`) — per the doc, the socket lives only in the web app's JS and runs unmodified inside the Android WebView (native `WebSocket` support, no native code needed).
- No Redis / Socket.IO adapter — single backend instance today, per the doc's explicit "don't add Redis until an actual horizontal-scaling decision is made."

## Problems encountered

- New files (`realtime.gateway.ts`, edits to `notifications.module.ts`/`notifications.service.ts`) picked up CRLF line endings on write, which the repo's Prettier config rejects. Fixed with `eslint --fix`. That same `--fix` run also touched 4 files I hadn't otherwise edited (`notifications.controller.ts` and others) — confirmed via `git diff --stat` (empty output) that these were line-ending-only, zero real content change, and reverted them with `git checkout --` to keep the commit clean rather than carry incidental whitespace noise.
- A first attempt at the live smoke test tried to also create a warehouse for the throwaway test agency; `register-agency` already auto-provisions one default warehouse, so the extra call hit the `MULTI_WAREHOUSE_NOT_ON_PLAN` gate. Removed the redundant step.

## Tests/build/verification performed

- Backend: `tsc --noEmit` and `nest build` both clean.
- **Live end-to-end smoke test** on a standalone instance (port 5098, stopped afterward): registered a throwaway agency (auto-provisions a default warehouse), created a consumer, connected two `socket.io-client` sockets (admin + consumer) authenticated with real access tokens, then placed an order as admin on behalf of the consumer (`OrdersService.placeOrder` → `notifyAdmins` → `NotificationsService.create`). Confirmed: the admin's socket received `{type: 'order_placed', notificationId, relatedOrder, relatedCustomer}` (thin, no order body) within the room-targeted event; the consumer's socket received nothing, since `order_placed` only notifies admins — the per-user room targeting is correctly scoped, not a broadcast.
- Frontend: `tsc --noEmit` and ESLint clean on all touched files. Live socket behavior in an actual browser session wasn't verified (no UI session run) — noting this explicitly rather than claiming it, consistent with how the RN shell/session-enforcement work was verified.
