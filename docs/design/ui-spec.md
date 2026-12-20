# UI spec: the CylinderKhata revamp
_For whoever builds the new UI. The look and behaviour reference is `docs/design/prototype/index.html`: open it in a browser, and use the blue bar to switch role, plan, language and theme. This file covers what the prototype can't show: where things go in the code, what the backend lacks, and the build order._

The prototype is a design reference, not code to copy. Its data, prices, route map and insights are samples.

## 1. Rules that hold on every screen
1. **One orange button per view.** Everything else is an outline button. Destructive actions are red text on an outline button, and always ask for confirmation.
2. **Colour has one job each.** Orange: main action and current nav item. Blue: links, IDs and charts. Green, yellow, red: status only, always with a word next to them.
3. **Say what happened.** Each action ends in a toast, and an action that needs the owner's approval says "sent for approval", not "done".
4. **Phone first.** Below 768px: tables become cards, dialogs become bottom sheets, the main button is pinned above the bottom bar. No sideways page scroll at 360px. Tap targets are at least 44px, main buttons 48px, input text 16px (smaller makes phones zoom in).
5. **Admin and manager work on the phone too.** They use the same Android app as agents and customers, so every admin screen must be fully usable at phone size, not only viewable. Use "See on phone" in the prototype bar.
6. **Gate by `features` and `limits`**, never by plan code. Hide the nav item, or show the locked panel with an upgrade link.
7. **Money** uses tabular figures and Indian grouping (₹1,24,500).
8. Every list has loading, empty and error states. The prototype shows empty states only; build the other two with the existing `ui/` skeletons.

## 2. Tokens
Change `frontend/src/app/globals.css` and `backend/src/common/theme/default-theme.ts` **in the same release**. After login, `RemoteThemeApplier` writes the backend values over the CSS ones, so a CSS-only change disappears. The two already differ today: CSS is neutral grey, the backend default is indigo `#6366f1`. `frontend/src/constant/theme.ts` holds the token names and needs a change only if a name is added.

| Token | Light | Dark |
|---|---|---|
| `--background` | `#f7f7f8` | `#0c0e12` |
| `--foreground`, `--card-foreground`, `--popover-foreground` | `#111318` | `#f1f2f4` |
| `--card`, `--popover` | `#ffffff` | `#16191f` |
| `--primary` | `#c8460c` | `#c8460c` |
| `--primary-foreground` | `#ffffff` | `#ffffff` |
| `--secondary`, `--muted` | `#f7f7f8` | `#1d2129` |
| `--muted-foreground` | `#5a6170` | `#a7adb9` |
| `--accent` (prototype: `--soft`) | `#fff3ed` | `#3a1f12` |
| `--accent-foreground` (prototype: `--on-soft`) | `#a63a08` | `#ffb08a` |
| `--destructive` | `#c81e1e` | `#ff9c9c` (there is one token for text and fill; text needs the lighter one) |
| `--border` | `#e5e7eb` | `#2b303a` |
| `--input` (field outline, darker than card borders) | `#8b919d` | `#6b7280` |
| `--ring`, `--chart-1` | `#3d5afe` | `#7d90ff` |
| `--sidebar` | `#111318` | same |
| `--sidebar-foreground` | `#e7e9ee` | same |
| `--sidebar-accent` | `#1e222b` | same |
| `--sidebar-border` | `#2a2f39` | same |
| `--sidebar-primary` | `var(--primary)` | same |

New tokens, CSS only (agencies don't customise them):

| Token | Light | Dark |
|---|---|---|
| `--link` / `--link-bg` | `#2f49d1` / `#eef2ff` | `#9dacff` / `#1f2647` |
| `--good` / `--good-bg` | `#067a4d` / `#e9f8f1` | `#5fd6a4` / `#12322a` |
| `--warn` / `--warn-bg` | `#8a5300` / `#fff8e1` | `#ffcf66` / `#38290c` |
| `--bad` / `--bad-bg` | `#b91c1c` / `#fdecec` | `#ff9c9c` / `#421a1c` |

- **White label:** an agency's colour replaces `--primary`. Derive `--accent` from it with `color-mix()`, or a blue agency gets orange tints. Check its contrast with `--primary-foreground` when it is saved.
- **Type:** Plus Jakarta Sans for headings, Inter for body, Noto Sans Devanagari as fallback in both. Load them in `app/layout.tsx` in place of Poppins.
- **Shape:** cards 16px radius, controls 10 to 12px, thin border, no shadow except on overlays.

## 3. Shared components
Restyle these; don't rebuild them.

| Component | Change |
|---|---|
| `components/PageHeader.tsx` | White band: title, one-line description, actions on the right |
| `components/KpiCard.tsx` | At most 4 per page; label, value, one line of context |
| `components/EmptyState.tsx` | Say what to do next, with a button |
| `orders/component/StatusBadge.tsx`, `orders/util/statusStyles.ts` | Soft chips using the good/warn/bad/link tokens |
| `shell/component/BottomNav.tsx` | Count badges and an optional raised centre item |
| `shell/constant/navigation.ts` | New groups (section 4); keep `requiresFeature` and `managerVisible` |
| `components/ui/dialog` | Bottom sheet below 768px |

New: `OrderStepper`, `StepFlow` (agent delivery), `QueueRow` (Today).

## 4. Screens and where they come from
Routes stay the same unless noted, so old links and push notifications keep working.

| Screen | Built from | Main change |
|---|---|---|
| Today (`/admin/dashboard`) | `dashboard`, `actionCenter` | One queue with filters. `/admin/actions` redirects here; charts moved to `/admin/reports`. Key figures include what was collected today and the cash agents hold |
| Orders, order detail | `orders` | Stepper on top, log below; cancelling asks for a reason |
| **Dispatch** (`/admin/dispatch`, new) | `deliveryOps`, `deliveryTracking`, `AssignAgentDialog` | Absorbs Delivery Ops and Live Tracking; both old links redirect. _Built 2026-12-20_ |
| Stock | `warehouses`, `inventoryAdjustments` | One page per godown, with movements |
| **Day close** (`/admin/day-close`, new) | cash-in-hand query | Section 5. _Built 2026-12-20_ |
| Customers, detail | `customers` | Tabs: Overview, Khata, Orders, Cylinders, Pricing |
| Payments | `transactions` | Renamed from Transactions |
| Agents, detail | `deliveryAgents` | Performance, attendance, targets, truck, cash |
| Managers, detail | `users`, `actionCenter` approvals | Permissions, approval, audit trail |
| Reports | `intelligence`, dashboard charts | Charts each have a table view |
| Settings, Plan | `settings`, `plan` | Grouped sections |
| Agent: run, stop, truck, nearby, account | `deliveryPortal` | "Next stop" card; delivery is 4 full-screen steps and a "saved" screen. _Built 2026-12-20_; cash and the end-of-day count are at `/delivery/handover` |
| Customer: home, order, orders, khata, account | `userPortal` | Pinned order total; OTP on the tracking screen |
| Platform: agencies, plans, add-ons | `platform` | Same shell and components |
| **Platform overview** (`/utility/dashboard`, new) | none, today it opens on Agencies | Demo requests and maintenance due |
| **Demo requests** (`/utility/demo-requests`, new) | none | Section 5 |
| Landing on the web (`/`) | none, today a redirect | Scrolling page with pricing and demo request (ROADMAP Phase 2.1) |
| Landing in the app and on phones (`/`) | same route | One screen, no vertical scroll (below) |

Nav groups: Workspace (Today) · Operations (Orders, Dispatch, Stock, Day close) · Customers and money (Customers, Payments) · Team (Agents, Managers) · Insight (Reports) · Setup (Settings, Plan).

**Landing in the app (D-13).** Five slides that move sideways; the logo, language button, dots and the two buttons stay in place.
- Use CSS scroll snap, so swiping works without a library. Auto-play every 4.5 seconds; stop on touch, with a visible pause button, and don't auto-play when the phone asks for reduced motion.
- It must fit from 360×560 up, and in landscape, in English and Hindi.
- Log in is the main button, because most people who open the app already have an account. A signed-in user skips this screen: keep the token check in `app/page.tsx`. Signed-out users must reach the right portal's login; the shell remembers it as `lastUserType`.
- No prices on this version. Google Play has rules on selling digital services inside apps, so check them before showing prices or payment links there.

## 5. Backend work for the new features
Gates are decided: D-7 in `register.md`.

**Day close** (every plan). _Built 2026-12-20_, module `day-close`; see its `CONTEXT.md`. Two choices differ from the first plan:
- Expected cash always comes from recorded payments, never from what the agent sends.
- Settling needs a reason when counted and expected differ, and marks the payments counted in the same transaction.
- Closing a day never blocks a delivery. Cash taken or counted after closing belongs to the next day, so an offline delivery that arrives late is safe.
- Cash stays with the agent who took it until it is counted, even if the order is completed or given to someone else.
- Empties given back use the same stock movement as `/delivery/return-empties`.

**Dispatch** (existing `deliveryPro`). _Built 2026-12-20._ Reuses `assignment-suggestions`, `ops-summary`, `exceptions`, `area-performance` and `active-agents`. `GET /delivery/dispatch-board` returns the whole board, to avoid a request per agent. Without the add-on, keep the plain agent picker. There is no truck capacity in the data model: the board compares what is loaded with what the stops need, by size. Drag always has a button alternative.

**Global search** (every plan). _Built 2026-12-20_, `GET /search`. One endpoint over orders, customers and agents, limited to the agency and, for managers, to their warehouse. Per D-3: names by text, phone and email by exact match only.

**Extra cylinders on the truck** (D-8, every plan). _Built 2026-12-20._ Before this, `markPickedUp` always moved exactly `originQuantity`.
- New `AgencyConfig.extraLoadMode`: `off` (default, as today), `approval`, `allowed`.
- Pickup accepts an optional `extraQuantity`. The backend checks the mode and the godown stock, whatever the screen shows.
- In `approval` mode the agent's request is stored on the order (`pending`, `approved`, `rejected`) and no stock moves until the agent loads. The approver can lower the number. The agent can always drop the request and load the order only.
- New manager permission `approveExtraLoad`. The existing `PendingManagerAction` queue covers manager to owner only; this is agent to manager or owner.
- Extra goes into the agent's `filledInventory`, never into the order or the bill. Record it on the stock movement and the order event.
- Agents need a way to return **filled** cylinders. Today `returnEmptiesToWarehouse` takes empties only. Limit the return to spare stock: on the truck, minus what loaded orders still need.

**Complete a part-delivered order** (D-9, every plan). _Built 2026-12-20._ Before this, `verifyAdmin` refuses anything that isn't `delivered`, so an order with 8 of 10 delivered stays open.
- New endpoint, for admins and managers with `completeDelivery` (including its approval step). Allowed only from `partial-delivery`. A reason is required.
- Set `originQuantity` and `totalAmount` to what was delivered, so invoices, reports, targets and exports stay correct unchanged. Keep the original quantity and total, the undelivered quantity, reason, person and time in `closedShort`. Set `quantity` to zero and the status to `completed`; clear the OTP.
- Recalculate `totalAmount` from `unitPrices` for what was delivered. Older orders have no `unitPrices`: refuse or ask for the amount.
- If more was paid or put on khata than the new total, credit the difference to the khata in the same transaction. The udhar limit check still applies, after that credit.
- Undelivered cylinders stay on the truck, or move back to the godown if the admin says so.
- The customer sees "You ordered 10 and received 8", and the invoice shows 8.
- The agent can mark "customer does not need it" during the delivery. That puts the order in the Today queue; it does not close it.
- **Fixed with this:** `cancel` accepted a `partial-delivery` order and marks the whole order cancelled, although part was delivered and may be paid. Refuse it, and point to this action instead.

**Plans and prices** (D-10, D-12). _Built 2026-12-20._ `Plan.billingPeriod` allows only `monthly`, `quarterly` and `annual`: add `one-time` for Growth (₹15,000). Add-ons use `annual`. Lower the limits of the default `Free` plan (`plans.service.ts`) and of the existing database row. Check `seed.ts`, which starts from that plan, and decide what happens to agencies already above the new limits.
- **Yearly maintenance** (D-14): starts one year after the agency joins Growth. Store the amount on the plan and the next due date on the agency. There is no payment gateway, so the platform team marks it paid, which moves the date one year on. Show it as due from 30 days before. Nothing is suspended automatically.

**Demo requests** (D-15). _Built 2026-12-20._
- New collection `demo_requests`: name, agency name, phone, orders a day, source (web or app), language, status (`new`, `called`, `demo_given`, `joined`, `not_interested`), note, created time. It belongs to the platform, not to an agency, so `assertSameAgency` doesn't apply; only the platform role may read it.
- The create endpoint is public: strict rate limit per IP, a hidden trap field against bots, length limits, and phone validation. Return the same answer for a repeated phone number, and update the existing open request instead of adding another.
- The phone number is personal data: encrypt it like user phones, never log it, link the privacy policy on the form, and delete closed requests after a set time (proposed: 12 months).
- Also email the platform owner on each new request (ROADMAP Phase 2.1), through the existing mail service. If the email fails, the request must still be saved.
- "Joined" opens Add agency with the details filled in.

## 6. Suggested build order
Each step can ship alone.
1. Tokens, fonts, shell, nav groups and the shared components. _Built 2026-12-20._ The normal `Table` turns into cards below 768px: give every `TableCell` except the first and the actions a `label`.
2. Agent run and delivery steps: used most, and on a phone. _Built 2026-12-20._
3. Today, Orders and order detail. _Built 2026-12-20._
4. Customer portal. _Built 2026-12-20._
5. Customers, Payments, Stock, Agents, Managers, Reports, Settings and platform. _Built 2026-12-20._ Hard-to-undo actions use `components/ConfirmDialog`.
6. Landing pages, platform overview, demo requests, maintenance and plan prices. _Built 2026-12-20_ with the name CylinderKhata; if Q-1 changes it, search the frontend for that word. The landing must link a privacy policy before launch (Phase 1).
7. Completing part-delivered orders and the cancel fix (built first, 2026-12-20): small, and it closes a real gap. Then extra cylinders.
8. Day close, Dispatch and search. _Built 2026-12-20._

Phase 1 of `ROADMAP.md` (compliance, hardening) still comes first; this is Phase 2.4 plus the features in section 5.

## 7. Done means, per screen
- Matches the prototype at 360, 768 and 1440px, light and dark, with no sideways scroll.
- Hindi works on customer and agent screens, and longer words don't break the layout.
- Works by keyboard; text contrast is at least 4.5:1.
- Checked in the Android app, not only in a browser.
- Checked with add-ons off and as a manager.
