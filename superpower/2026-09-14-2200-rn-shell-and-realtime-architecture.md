# React Native App Shell & Real-Time Data Architecture

**Date**: 2026-09-14. **Status**: design/solutioning, not yet approved or built.

## What this document is

A production-oriented architecture for the CylinderKhata React Native app shell (Android-only, first phase) and the data-consistency/real-time problem that comes with wrapping the existing Next.js web app in a WebView. This supersedes the *how* in `futureImprovement.md` §5 (which already anticipated a bare-RN WebView shell with a typed bridge, MMKV/Keychain storage, and Firebase push — this doc refines that into a concrete, reasoned architecture rather than a one-paragraph sketch) without changing its *why* or its place in the phase ordering (last implementation phase, after `/user`/`/delivery` web portals are complete — which they already are).

**Naming**: the brief refers to the mobile app as **CylinderKhata** (renamed from PurtiCylinder) and to the backend/web platform as **GasFlow Pro**. This doc uses CylinderKhata for the app shell and refers to the existing backend/frontend by their current repo names (`backend/`, `frontend/`) since no rename has been executed — reconcile the platform-wide name later; it doesn't affect any decision below.

---

## A. Recommended Architecture

**REST + React Query stays the primary data layer, unchanged. No socket layer in v1.** The React Native shell is a thin, native-feature-only wrapper around the existing web app running in a WebView; it does not hold a second copy of business logic, auth logic, or (in v1) a real-time connection.

Why not sockets immediately: the staleness problem described in the brief has two genuinely different causes that get conflated:

1. **"My own WebView didn't refetch after I did something."** This is a React Query cache-invalidation hygiene problem that exists today, on the web app, independent of any WebView — it's just more visible in an app context because there's no browser chrome (no manual refresh, no tab-switch-triggered refocus in the same way). This is fixable with **zero new infrastructure**: audit mutations' `invalidateQueries` keys, make sure the WebView forwards Android lifecycle to JS correctly so `visibilitychange`/focus-based refetch fires like a real browser tab, and tune `staleTime`/polling on the handful of screens that need it. The app already does this successfully today — Live Tracking polls every 60s, the admin agent list every 15s (`frontend.md` §10a) — this pattern already works and scales to a few more screens without new infra.
2. **"User A did something and User B (a different browser tab, a different device) doesn't know."** This is a genuine server-push problem — no amount of client-side cache logic fixes it, because User B's client has no signal that anything changed. This is the class of problem sockets/push actually solve. But it doesn't require sockets *everywhere* — only for the specific cross-user interactions that matter (order assigned to an agent, order status changed, inventory dipped low) — most of which the backend **already detects and fans out**, via `NotificationsService` (backend.md §13), just as in-app notifications rather than live cache invalidation.

Given the "boring and stable" mandate, the recommendation is staged:

- **Now (v1)**: fix (1) — React Query invalidation hygiene + WebView lifecycle forwarding + the existing polling pattern extended to 1-2 more screens if needed. Zero new infrastructure, zero new native dependencies, fixes the majority of the complaint.
- **Later, only if (1) proves insufficient**: build a **thin event-bus socket layer** — the socket lives *only in the web app's JS* (which runs identically in a real browser and inside the WebView; Android's WebView is a full browser engine with native `WebSocket` support, so there's nothing native to build for this). Events carry an identifier and a type, never a full payload (`{"type":"ORDER_UPDATED","orderId":"purti-o-000042"}`, not the order itself) — the client reacts by invalidating the matching React Query key and letting the existing REST endpoint (with all its existing authorization/shaping logic) do the actual fetch. This means the socket layer never becomes a second source of truth, never needs its own authorization/field-visibility rules (e.g. OTP-stripping-for-agents, already REST-only today), and a missed event during a disconnect is self-healing (reconnect just invalidates the active screen's queries — no event replay/log needed).
- **The RN shell never holds a socket connection.** Its only real-time-adjacent job is push notifications (FCM) for the case the WebView isn't even running (app backgrounded/killed) — a fundamentally different problem (re-engagement, not live sync) already anticipated by the existing `pushNotifications` plan-feature flag (`featureGating.md`: "renamed from smsNotifications... enforcement deferred until the mobile app exists to receive push tokens" — this doc is that mobile app arriving).

This keeps the RN shell exactly as small as the stability mandate wants: WebView container, auth/session glue, push notifications, a narrow bridge. Everything else — including, if it's ever built, the real-time layer — lives in the web app, which can then evolve completely independently of the native shell (the explicit goal in the brief).

---

## B. Alternatives Considered

| # | Approach | Verdict |
|---|---|---|
| 1 | REST + React Query only | **Recommended starting point.** Zero new infra. Solves same-user staleness once invalidation hygiene is fixed. Doesn't solve cross-user staleness, but that gap is currently tolerated on desktop web too (no complaints on record about it there) — an app doesn't need to solve a problem the web product hasn't been asked to solve yet. |
| 2 | REST + React Query + Push | **Recommended addition for v1.** FCM for backgrounded re-engagement ("you have a new order") and for the session-invalidated-elsewhere signal (§C). Doesn't touch foregrounded live staleness — different problem, cheap to add, mobile-standard (already anticipated by the `pushNotifications` feature flag). |
| 3 | REST + WebSocket inside the WebView (web app owns the socket) | **Recommended future step, if/when needed.** Works identically in a real browser tab and in the WebView — no native code required. The only "con" (socket pauses when the WebView is backgrounded/JS timers frozen) isn't actually a con: that's exactly the case push notifications cover instead. |
| 4 | REST + WebSocket in the RN shell + native↔WebView bridge relay | **Not recommended.** Requires a socket.io-client native dependency, a bidirectional event-relay bridge, and native reconnect/auth logic that duplicates what the web app would otherwise do itself — while a real browser tab (same web app, no app wrapper) still needs its *own* socket implementation anyway. Ends up as two socket implementations to maintain instead of one, directly against "boring, stable, minimal native dependencies." Only justified if a feature genuinely needs the socket alive while the WebView itself is suspended — no such feature exists today (that's what push is for). |
| 5 | Hybrid (= #3 plus minimal RN glue: push notifications, and a native "app resumed" hook as a defensive fallback if WebView lifecycle forwarding is ever unreliable) | **This is what "Recommended Architecture" above actually is.** Not a separate option so much as the honest destination of #3 once you add the two things RN *must* own (push, and being the thing the OS backgrounds/kills). |

---

## C. Authentication Architecture

### Where tokens live

**The WebView's own persistent storage stays the source of truth for tokens — unchanged from today's web app.** The backend already returns access+refresh tokens in the JSON body rather than cookies specifically so the same flow works for web, Swagger, and a future WebView app without cookie/CORS complications (`backend.md` §4) — this was already built for this exact moment. Each portal's existing `localStorage`-based token storage (`pc_admin_*`/`pc_user_*`/`pc_delivery_*`, `frontend.md` §5) needs **no changes** to work inside a WebView: Android's WebView persists `localStorage` across app restarts by default (it's backed by the app's own data directory, not cleared unless the user clears app storage or the OS evicts under extreme storage pressure — rare for an actively-used app). This is what makes "don't make me log in again" mostly free: a persistent (non-incognito) WebView pointed at the same origin already has the session sitting in storage the moment the app reopens.

**The RN shell does not need to store the actual tokens.** What it stores (MMKV, Android Keystore-backed encryption) is a **lightweight session marker** — `{ userId, role, agencyId, environment }`, not credentials — purely so native code can make UX decisions (which portal URL to open, which push topics to subscribe to, native splash tailored to role) without waiting for the WebView to boot and read its own storage first. This is populated by a native↔web bridge event on login success and cleared on logout — see the lifecycle diagram below.

### Complete lifecycle

```text
First Login (inside WebView)
    │
    │  Web app's existing LoginForm → POST /auth/login → tokens in response body
    ▼
Token Storage (WebView localStorage, existing pc_<portal>_* keys — UNCHANGED)
    │
    │  Bridge: web → native postMessage { type: "AUTH_STATE", userId, role, agencyId }
    ▼
Native Session Marker (MMKV, encrypted) — role/portal/env only, no tokens
    │
    ▼
WebView Authentication — already done; nothing further needed, page is now logged in
    │
════ App backgrounded / killed / device rebooted ════
    │
App Restart
    │
    │  RN shell reads the native session marker (fast, synchronous) to decide
    │  which portal URL to point the WebView at, show a role-appropriate splash
    ▼
WebView Recreated, same origin, same persistent storage
    │
    │  Web app boots exactly as it does on a normal page load: reads localStorage,
    │  finds tokens, calls GET /auth/me through its existing AuthWrapper
    ▼
Session Restore — succeeds silently if tokens still valid; no native involvement
    │
    ▼
Token Refresh — entirely inside the WebView's existing axios interceptor
    │  (single-flight refresh-on-401, frontend.md §5) — UNCHANGED, no native code
    ▼
Logout (user taps logout in the web app)
    │
    │  Existing web logic clears localStorage + redirects to login — UNCHANGED
    │  Bridge: web → native postMessage { type: "LOGGED_OUT" }
    ▼
Native clears its session marker, unregisters the FCM token from the backend
```

### Admin / Delivery Agent — single session

The brief requires only one active web session *and* one active app session per admin/delivery-agent account. **This cannot be enforced client-side at all — it's a backend feature that doesn't exist yet.** Today (`backend.md` §14): "refresh tokens are not rotated or blacklisted on use," and there is no `/auth/logout` endpoint (confirmed: no route exists) — logout is purely a client-side token deletion with zero server-side effect. To actually enforce "signing in elsewhere ends the other session," the backend needs:

- A per-user "active session" record (could be as simple as one `activeRefreshTokenId` field on `User`, or a small `Session` collection if multiple concurrent devices ever need distinguishing) — on `POST /auth/login`, generate a new session id, store it, and every future refresh must present a matching one or fail.
- A real `POST /auth/logout` that clears that record server-side (currently a no-op).
- A way to *tell* the now-invalidated client its session ended, since it holds a still-technically-valid-looking access token until it expires: either (a) do nothing and let the next refresh-attempt fail naturally (simplest, slight delay), or (b) push a silent FCM data message immediately so the app can force-logout right away (better UX, only reachable from the RN shell — web browser tabs would still rely on (a) unless web push is also added later).

Given this is genuinely new backend surface (not something the RN shell can paper over), it belongs in its own implementation phase (see §G) rather than being assumed as "just an app feature."

**Note on scope**: the "single session" rule is per the brief specific to Admin/Delivery Agent — the enforcement above should gate on role, not apply globally, so Customer logins are never affected by it.

### Customer

No single-session restriction. Customers get the identical persistent-WebView-storage session restore described above, but the enforcement logic in the previous section simply never triggers for `consumer` role — same mechanism, different policy, not a different code path.

---

## D. Real-Time Data Architecture (design for *if/when* built — not v1)

```text
Mutation (e.g. OrdersService.assignDeliveryAgent)
   │
   ▼
Backend — already fans out via NotificationsService.create()/createMany()
   │        (this is the existing choke point; reuse its recipient-resolution
   │         logic, don't build a parallel authorization system for sockets)
   ▼
Domain Event — thin: { type: "ORDER_UPDATED", agencyId, orderId }
   │            NEVER the full Order object — the socket layer must not become
   │            a second place that needs OTP-stripping / field-visibility rules
   ▼
Authorization — same recipient set NotificationsService already computed
   │            (the relevant consumer + all agency admins + the assigned agent)
   ▼
Socket — a thin NestJS gateway (e.g. @nestjs/websockets + socket.io), rooms keyed
   │      by agencyId and/or userId, JWT-authenticated identically to REST
   ▼
Client (web app — same code path whether in a real browser tab or the WebView)
   │
   ▼
React Query invalidateQueries(['orders', orderId]) / (['orders','list',agencyId])
   │        — the REAL fetch still goes through the existing REST endpoint,
   │           so all existing authorization/shaping logic applies unchanged
   ▼
UI updates via existing render logic — zero new UI code
```

**Reconnect/resync**: because the socket never carries authoritative data, a missed event during a disconnect is self-healing — on reconnect, invalidate the active screen's query keys (or just call `queryClient.invalidateQueries()` broadly; React Query only *refetches* mounted/active queries, so this is cheap, not a "refetch everything" storm). No event log, no replay protocol, no "did I miss anything" bookkeeping — this is the main payoff of the thin-event design.

**Where the socket lives**: only in the web app's JS. It runs unmodified in a real browser tab and inside the Android WebView (which has native `WebSocket` support as a full browser engine) — no native socket dependency, no bridge relay needed for this.

---

## E. Responsibility Split

```text
React Native shell
  - WebView container: create/pause/resume/destroy lifecycle
  - Hardware back → webview.goBack(), fallback to app-exit at root
  - Environment selection (UAT/PROD) — build-time product flavor, not runtime toggle
  - Push notifications: FCM registration, display, tap → deep-link into the right
    WebView screen, handling the "session invalidated elsewhere" silent push
  - A narrow, typed bridge (postMessage both directions): login/logout state to
    native (session marker + push-topic subscription), forced-logout instruction
    to web, "app resumed" as a defensive fallback if native lifecycle forwarding
    to the WebView's JS ever proves unreliable
  - Lightweight encrypted session marker (MMKV) — role/portal/env, NOT tokens
  - Splash screen while the WebView boots

WebView (= the existing web app, unchanged)
  - 100% of business UI, business logic, forms, data fetching (React Query)
  - Login/logout/token-refresh flow — entirely unchanged from today
  - Theme, i18n, everything in frontend.md
  - The real-time socket connection, if/when §D is built

Backend (existing NestJS API, unchanged REST surface + additions noted in §C/§G)
  - REST API — unchanged
  - NotificationsService — unchanged, becomes the reused authorization source for
    domain events if/when §D is built
  - New: real POST /auth/logout, per-user active-session tracking for the
    admin/delivery-agent single-session rule, device/FCM-token registry

Socket layer (deferred, not v1)
  - A thin gateway authenticating via the same JWT the REST API already validates,
    relaying domain events to the right agencyId/userId rooms — never a data store,
    never a second authorization system
```

---

## F. Deployment Architecture

**UAT vs. PROD**: separate backend deployments (already the pattern — per-environment `MONGO_URL`/`.env`), separate web app deployments, and on the app side, **Android product flavors** (`uat` / `prod`) with distinct `applicationId` suffixes so both can be installed side-by-side on a tester's device, each baking in its own API/web base URL at build time. A runtime environment switcher inside the app is explicitly *not* recommended — it's one more thing that can be in the wrong state and silently point a tester at the wrong backend; a build-time flavor removes that failure mode entirely.

**Single backend instance (current state, per `backend.md`)**: no Redis needed, even once §D's socket layer exists — one Node process can hold every socket connection in memory and broadcast directly; Socket.IO's default in-memory adapter is sufficient.

**Multiple backend instances (future)**: this is when Redis becomes necessary — a socket client connected to instance A needs to receive an event triggered by a mutation handled by instance B. `@socket.io/redis-adapter` is the standard, low-risk answer (Redis pub/sub fans the event out to every instance, each of which then pushes to its own locally-connected sockets). Note this trigger isn't only "multiple servers" — running the same Node app in PM2 cluster mode on a *single* Hostinger VPS also creates multiple independent processes with the identical problem, so "one VPS" doesn't automatically mean "skip Redis" the moment clustering is turned on for CPU utilization. Railway similarly starts single-instance by default and would hit the same wall if scaled horizontally. **Recommendation: don't add Redis until an actual horizontal-scaling decision is made — it's a well-understood, bounded addition at that point, not a foundational one to pre-build.**

---

## G. Phased Implementation Plan

Ordered exactly per the brief's priority: **stability → authentication → WebView session restoration → data consistency → real-time events → scaling.**

1. **Stability foundation.** Scaffold the RN shell fresh (bare React Native, not Expo — matches the existing `futureImprovement.md` §5 decision), New Architecture on by default, targeting the most recent RN stable release verified against Android API 36 + 16KB page-size compliance at build time (this landed via updated NDK/AGP toolchains — re-verify against RN's own compatibility notes when implementation starts, since the specific minimum version shifts). Basic WebView pointed at a build-time UAT/PROD URL, hardware back button, splash screen. No auth-specific native logic yet — prove the shell is stable with the web app's *existing* login flow working unmodified inside it.
2. **Authentication + session restore.** Add the native↔web bridge for login/logout state and the lightweight session marker (§C). Build the backend pieces the single-session rule actually requires: real `POST /auth/logout`, per-user active-session tracking gated to admin/delivery-agent roles only.
3. **Push notifications.** FCM registration + device-token registry endpoint on the backend, tap-to-deep-link, and the silent "session invalidated elsewhere" push wired to the native forced-logout path.
4. **Data consistency hygiene (no sockets).** Audit the web app's existing React Query mutations for invalidation-key completeness (web-app work, not RN work), confirm the WebView correctly forwards Android `onResume`/`onPause` to the page's `visibilitychange`/focus events, extend the existing polling pattern (60s/15s precedent) to any additional screen that needs it.
5. **Real-time events — only if step 4 doesn't fully resolve the complaint.** Build the thin-event socket layer from §D, in the web app only, backend reusing `NotificationsService`'s existing recipient resolution.
6. **Scaling — only when an actual horizontal-scaling decision is made.** Add Redis + the Socket.IO adapter at that point, not before.

## Open questions for the user

- Confirm "CylinderKhata" vs. "GasFlow Pro" naming scope (app only, or the whole platform) — doesn't block any decision above, but affects what gets renamed where.
- Confirm the single-session backend work (step 2 above) is in scope now, or should ship after the shell is otherwise stable — it's real new backend surface, not a client-side toggle.
- Confirm whether step 5 (real-time events) should be scoped/estimated now or genuinely deferred until step 4 is shipped and evaluated against real usage.
