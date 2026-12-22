# V2 backlog: what to build next (free to run)
_Written 2026-12-22 for the owner and for Claude Code cloud sessions. Research checked 2026-12-22; prices and limits change, so re-check a source before relying on it._

## How to use this list
- **One item = one cloud session = one pull request into `v2-new-feature`.** Never into `main`: a push to `main` deploys the live site and backend.
- Start a session with the prompt in `docs/v2-cloud-prompts.md` and the item ID.
- When `v2-new-feature` has been tested end to end, it is merged into `main` once.
- The owner ticks an item (`[x]`) after merging its PR. Sessions don't edit this file, so parallel PRs don't conflict.

**Columns:** *Size* S ≈ under 2 h of agent work, M ≈ half a day, L ≈ a day or more. *Cloud* = can be fully built and checked in a cloud session (yes), or needs the database, a secret or a real phone for the last check (partly). *Where* = BE backend, FE frontend.

## Suggested order for the 2x window (ends 4 Jan, 5:30 AM IST)
1. **Today:** V2-20 (CI), so every later PR gets checked automatically.
2. **Before the reset (use it by 25 Dec, 1:29 PM IST):** the big sell-now items V2-01, V2-02, V2-04, V2-06, V2-14, run in parallel.
3. **After the reset:** V2-15 (customer import), V2-03, V2-05, V2-07 to V2-13, V2-16 to V2-19, then hardening (B) and performance (C).
4. **App release (E):** let the cloud write V2-60 to V2-66, then build and test them together on the laptop.
5. **Small polish (D)** to fill gaps between reviews.

Running many sessions at once is fine; **merging** them should be one at a time, with a check of the branch preview in between.

---

## A. Sell-now features (cost nothing to run)

- [ ] **V2-01 WhatsApp share buttons (no API).** *M · FE · Cloud: yes*
  - **Why:** agencies already work on WhatsApp. One tap sends an udhar reminder, an order confirmation or a receipt from the agent's or owner's own WhatsApp.
  - **How:** `https://wa.me/<91phone>?text=<urlencoded>` links. Free; it only opens WhatsApp with the text filled in, and the person presses Send. Use a shared helper in `frontend/src/utils/` and message templates in English and Hindi through `t()`.
  - **Where:** customer detail (udhar reminder with the balance), order detail (confirmation, delivered receipt), agent's delivery done screen, Today page "due reminders".
  - **Done when:** links open WhatsApp with the right number (country code 91, digits only) and text; Hindi strings added; no phone number is logged.

- [ ] **V2-02 UPI QR and pay link from the agency's own UPI ID.** *M · BE+FE · Cloud: partly (scan on a phone)*
  - **Why:** collect money without a payment gateway or its fees. The agent shows a QR at the door; the customer pays from any UPI app.
  - **How:** agency settings get `upiId` (VPA) and `upiPayeeName` (validated, stored on the agency). The FE builds `upi://pay?pa=<vpa>&pn=<name>&am=<amount>&cu=INR&tn=<order no>` and draws a QR with a small client-side QR library. The payment is still recorded by the agent (method UPI) because there is no gateway confirmation.
  - **Fees (for sales talk):** under the framework in force since 15 Oct 2026, small merchants with up to ₹1 lakh a month in UPI QR receipts pay no fee, and other merchant payments over ₹2,000 carry a 0.4% fee ([PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2310586), [Business Today](https://www.businesstoday.in/personal-finance/story/upi-mdr-rules-rs12-on-rs3000-rs200-on-rs50000-and-rs300-cap-on-rs75000-payments-check-faqs-555724-2026-09-15)). That is between the agency and its bank; CylinderKhata charges nothing.
  - **Link format:** [Google Pay India deep links](https://developers.google.com/pay/india/api/android/in-app-payments).
  - **Done when:** QR on the agent's payment step and in the customer portal's udhar page; settings validation; backend accepts and returns the fields (no plan gate unless the owner decides one).

- [ ] **V2-03 Share the invoice/receipt as a PDF or image.** *M · FE · Cloud: partly*
  - **Why:** customers and owners want proof of payment on WhatsApp.
  - **How:** reuse `frontend/src/module/orders/component/OrderInvoice.tsx`. Generate on demand (never stored, per the repo rule), then the Web Share API on phones, with a download fallback. In the app, check whether the WebView supports `navigator.share`; if not, fall back to download plus the V2-01 link.
  - **Done when:** works in Chrome on Android and degrades cleanly on desktop.

- [ ] **V2-04 Refill due list and reminders.** *M · BE+FE · Cloud: yes*
  - **Why:** "who will need a cylinder this week" brings repeat orders without extra marketing.
  - **How:** for each customer, the typical gap between their last deliveries (median of the last 3–5). Customers past or near their usual date appear in a "Refill due" card on Today, each with the V2-01 WhatsApp reminder. Compute in a repository aggregation, not a loop per customer.
  - **Done when:** endpoint with tests (tenant-scoped, `assertSameAgency` where by-id), card with loading, empty and error states.

- [ ] **V2-05 Customer re-order link and QR.** *M · FE (+BE if a new route) · Cloud: yes*
  - **Why:** ROADMAP Phase 4.4. A sticker on the cylinder or a link on WhatsApp gets customers ordering themselves.
  - **How:** an agency QR/link that opens the customer portal sign-in for that agency, then "Order the same again" in one tap. No SMS OTP (that costs money); use the existing customer sign-in.
  - **Done when:** printable QR from settings, one-tap re-order in the user portal.

- [ ] **V2-06 Demo agency: seed and one-command reset.** *L · BE script · Cloud: partly (runs against the dev DB)*
  - **Why:** ROADMAP Phase 2.2. The marketing team needs a realistic agency on a phone.
  - **How:** `backend/src/scripts/demo-seed.ts`: one agency, 2 warehouses, 4 agents, 80 customers, 60 days of orders, payments, udhar and empties. Go through the repositories so PII is encrypted (see `backend/src/scripts/pii-migrate.ts` for how a script boots). `--reset` deletes only that demo agency's data. Refuse to run against `purticylinder` (prod).
  - **Done when:** unit tests for the generators; the owner runs it once on `purticylinder_dev`.

- [ ] **V2-07 New agency onboarding wizard.** *L · FE (+BE) · Cloud: yes*
  - **Why:** ROADMAP Phase 2.3. A new agency is set up in minutes without help.
  - **Steps:** cylinder types and prices, first warehouse, first agent, UPI ID (V2-02), done. Skippable; re-openable from settings.

- [ ] **V2-08 Landing page prices from the API.** *S · FE (+public BE route) · Cloud: yes*
  - **Why:** prices on the landing page come from a hardcoded `OFFERS` list in `frontend/src/module/landing/constant/landing.ts` and can drift from the real plans.
  - **How:** a public read-only endpoint listing active plans and add-ons (no agency data), used by the landing page, with the current list as the fallback.

- [ ] **V2-09 Install the website as an app (PWA).** *S · FE · Cloud: yes*
  - **Why:** an agency can start before the Play Store release, and on phones without the app.
  - **How:** Next.js `app/manifest.ts`, icons, theme colour. No offline caching of data (stale udhar figures would be worse than none).

- [ ] **V2-10 Daily summary email to the owner.** *M · BE · Cloud: partly (needs the Brevo key to send)*
  - **Why:** the owner sees the day without opening the app: deliveries, cash and UPI collected, new udhar, low stock.
  - **How:** opt-in setting, one email per agency per day through the existing `backend/src/common/mail/providers/brevo-mail.provider.ts`. **Brevo free = 300 emails/day shared by all sending** ([Brevo](https://help.brevo.com/hc/en-us/articles/208580669)), so cap it and keep demo-request emails working.

- [ ] **V2-11 Hindi coverage check.** *S · FE · Cloud: yes*
  - **How:** a script that finds every `t("...")` string missing from `frontend/src/constant/translations/hi.ts`; add the missing ones; run it in CI (V2-20).

- [ ] **V2-12 Invite customers to the app over WhatsApp.** *S · FE · Cloud: yes*
  - **How:** from the customers list, a V2-01 link with the sign-in link and the agency name.

- [ ] **V2-13 Customer statement to share.** *S · FE · Cloud: yes*
  - **How:** udhar statement for a date range (reuse `LedgerStatementCard`), printable and shareable like V2-03.

- [ ] **V2-14 GST-ready invoice.** *L · BE+FE · Cloud: yes*
  - **Why:** ROADMAP Phase 4.1, often a deal-breaker for a registered business.
  - **How:** agency GSTIN and address in settings; per cylinder type an HSN code and GST rate **set by the agency** (don't hardcode rates); invoice shows taxable value, CGST/SGST or IGST and invoice number series. Generated on demand.
  - **Check with the owner:** the exact rates and whether prices are entered tax-inclusive.

- [ ] **V2-15 Import customers from Excel/CSV.** *M · BE+FE · Cloud: yes*
  - **Why:** every agency already has a customer list. Typing 500 customers by hand stops a sale; importing it closes one.
  - **How:** upload a CSV (template to download), preview with row errors (bad phone, duplicate), then import through the users repository so PII is encrypted. Respect `maxConsumers`. Parse in memory; never store the file.
  - **Done when:** 1,000 rows import in one go with a clear error list; tests for the parser and the limit.

- [ ] **V2-16 Expenses and simple profit.** *M · BE+FE · Cloud: yes*
  - **Why:** owners want "did I make money this month?", not only sales.
  - **How:** record expenses (fuel, salary, rent, vehicle, other) with date and amount; a monthly view of collections minus expenses. Optional plan gate (decide in the PR, record in `featureGating.md`).

- [ ] **V2-17 Nearest-next order for the agent's run.** *M · FE (+BE) · Cloud: yes*
  - **Why:** fewer kilometres per day is an easy sales line for owners.
  - **How:** sort the agent's open orders by distance from the agent's current spot, then from each stop to the next (straight-line, no paid routing API). The agent can still reorder by hand.

- [ ] **V2-18 Customer rating after delivery.** *S · BE+FE · Cloud: yes*
  - **How:** 1–5 stars and an optional note in the customer portal after a delivery; average per agent on the agent performance page.

- [ ] **V2-19 Money activity history for the owner.** *M · BE+FE · Cloud: yes*
  - **Why:** owners' biggest fear is cash going missing; a clear "who changed what" list builds trust.
  - **How:** a read-only feed of payments, udhar changes, day-close differences and edits, from the existing order events and ledger. Filter by agent and date.

## B. Fixes and hardening

- [ ] **V2-20 GitHub Actions CI.** *S · Cloud: yes*. Typecheck, lint, jest and `next build` on pull requests into `v2-new-feature` and `main`. Watch the free minutes: GitHub's billing page lists 2,000 minutes a month on Free for private repos ([GitHub](https://docs.github.com/billing/reference/product-usage-included)); cache `node_modules`.
- [ ] **V2-21 Backend: payment above ₹0 at delivery.** *S · BE · Cloud: yes*. Mirror the frontend rule from 2026-12-22: if cylinders are handed over on this visit and the order still owes, the payment must be above 0 (`OrdersService.deliver`). Spec next to `orders.service.deliver-empties.spec.ts`.
- [ ] **V2-22 Backend: enforce `udharManagement`.** *S · BE · Cloud: yes*. Refuse `method: "credit"` when the feature is off (see `featureGating.md`). Update `featureGating.md`.
- [ ] **V2-23 Enforce `pushNotifications`.** *S · BE · Cloud: yes*. Skip sending when the feature is off. Update `featureGating.md`.
- [ ] **V2-24 Sentry (free plan).** *M · BE+FE · Cloud: partly (the owner adds the DSN)*. Free Developer plan: 5,000 errors a month, one user ([Sentry pricing](https://sentry.io/pricing/)). DSN in env only; scrub PII (no email, phone, address, location in events).
- [ ] **V2-25 "Server is waking up" screen.** *S · FE · Cloud: yes*. Render's free plan sleeps after 15 minutes without traffic and takes about a minute to wake ([Render](https://render.com/docs/free)). When the API is slow, show a friendly wait screen instead of an error. (Pinging to keep it awake uses most of the 750 free hours; a paid instance is the real fix once selling.)
- [ ] **V2-26 Auth rate limits review.** *S · BE · Cloud: yes*. Confirm limits on login, OTP and password reset; add tests.
- [ ] **V2-27 Push to the admin when a manager submits an approval.** *S · BE · Cloud: yes*. Known follow-up in `todo.md`.
- [ ] **V2-28 "Download my data" (DPDP).** *M · BE+FE · Cloud: yes*. ROADMAP Phase 1.2. A user downloads their own data as JSON, built on demand through the repositories (decrypted for them only).
- [ ] **V2-29 Database export routine.** *M · script · Cloud: partly*. A script that exports one agency or the whole dev DB to a local file the owner keeps. Atlas free clusters hold at most 512 MB ([Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)); also report current size.

## C. Performance (ROADMAP Phase 3; measure before and after)

- [ ] **V2-40 Compound indexes** for orders, attendance, notifications and order events (agency + status/date). *S · BE*
- [ ] **V2-41 Cache `hasFeature()`** per agency with a short TTL; clear it when the plan or add-ons change. *S · BE*
- [ ] **V2-42 N+1 loops:** agent suggestions in `orders.service.ts`, `intelligence-report.service.ts`, `attendance.service.ts` (bulkWrite), `delivery-sla.service.ts`. One PR per file. *S each · BE*
- [ ] **V2-43 Typeahead pickers** instead of `limit: 200/500` lists. *M · BE+FE*
- [ ] **V2-44 Stop polling** where sockets already refresh the data. *S · FE*
- [ ] **V2-45 Load charts lazily** (`next/dynamic` for recharts). *S · FE*

## D. UX polish

- [ ] **V2-50** `loading.tsx`, `error.tsx`, `not-found.tsx` per portal. *S · FE*
- [ ] **V2-51** One shared `EmptyState` used everywhere. *S · FE*
- [ ] **V2-52** Phone audit of half-width fields in dialogs (e.g. "Place a new order" in `PlaceOrderDialog.tsx`): full width on phones. *S · FE*
- [ ] **V2-53** Offline banner and retry for agents on weak networks. *S · FE*
- [ ] **V2-54** Consistent page headers across portals. *S · FE*

- [ ] **V2-55** Skeleton placeholders instead of spinners on lists and dashboards. *S · FE*
- [ ] **V2-56** Touch and accessibility audit at 360px: tap targets at least 44px, labels on every input, contrast in dark mode. *M · FE*
- [ ] **V2-57** Lighthouse mobile run on the main pages; fix the top issues; record scores before and after. *S · FE*

## E. Android app polish (App/; code in the cloud, build and test on your laptop)
A Gradle build and a phone check are needed for each, so these are *Cloud: partly*. Batch them into one app release.

- [ ] **V2-60 Offline and error screen.** *S*. Today a lost network or a sleeping server shows Android's default error page. Add `renderError`/`onHttpError` in `App/src/screens/WebViewShell.tsx` with a branded "No connection / Server waking up" screen and a Retry button.
- [ ] **V2-61 Open other apps from links.** *S*. Make `tel:`, `upi:`, `whatsapp:`, `wa.me`, `intent:` and map links open the right app (`onShouldStartLoadWithRequest` + `Linking.openURL`), never inside the WebView. Needed by V2-01 and V2-02.
- [ ] **V2-62 Downloads and sharing in the app.** *M*. CSV exports and invoice files don't download from a WebView by default. Bridge message from the web (file name, type, base64) → save to Downloads or open the Android share sheet. Check what happens today first.
- [ ] **V2-63 No white flash.** *S*. The shell's background and loading overlay are white (`styles` in `WebViewShell.tsx`); match the splash and dark mode, and set status/navigation bar colours from the web theme.
- [ ] **V2-64 Back button.** *S*. Back closes an open dialog or sheet first, then goes back; on the home screen, "Press back again to exit". The web side must expose "a dialog is open".
- [ ] **V2-65 Pull to refresh.** *S*. Check react-native-webview's support on Android; otherwise a web-side pull-to-refresh on list pages only.
- [ ] **V2-66 About and help.** *S*. App version, links to privacy, terms and account deletion, and "Contact support" (a V2-01 WhatsApp link to your number).
- [ ] **V2-67 Play in-app update prompt.** *S*. Free Play Core API; only once the app is on the Play Store.

## F. Later: needs money (listed, not for now)

| Item | Cost (checked 2026-12-22, verify before deciding) |
|---|---|
| Automatic WhatsApp messages (Business Platform API) | Billed per delivered message. India, per vendor-published rate cards: about ₹0.86 marketing and ₹0.115 utility/service, plus 18% GST. Service replies: 1,000 a month free, then charged since 1 Oct 2026. Check Meta's own rate card first. ([amomic](https://amomic.in/blog/whatsapp-business-api-pricing-india), [chatlivo](https://blog.chatlivo.com/whatsapp-business-api-pricing/)) |
| SMS OTP or reminders | Paid per SMS, plus DLT registration in India. |
| Razorpay subscription billing (self-serve upgrade) | Gateway fees per payment. |
| **Vercel Pro for the website** | Vercel's Hobby plan is for **non-commercial personal use only**; once agencies pay, the site needs Pro or another host ([Vercel](https://vercel.com/docs/limits/fair-use-guidelines)). Plan this before the first paying agency. |
| Render paid instance | Removes the 15-minute sleep and the 1-minute cold start ([Render](https://render.com/docs/free)). |
| Atlas Flex or paid tier | When data nears 512 MB (Flex allows up to 5 GB). |

## Competitor note
LPGSoft (an Indian distributor product) lists booking, inventory, delivery tracking, GST billing, staff, reports and WhatsApp alerts ([LPGSoft](https://ymtsindia.com/lpgsoft)). CylinderKhata already covers most of these; V2-01, V2-04 and V2-14 close the visible gaps. Customers can already book refills through the oil companies' own WhatsApp and missed-call numbers ([oneindia](https://www.oneindia.com/india/lpg-cylinder-booking-how-to-refill-your-hp-indane-gas-cylinder-by-missed-call-sms-or-whatsapp-8024289.html)), so the agency's value is in delivery, udhar and collection, not booking alone.
