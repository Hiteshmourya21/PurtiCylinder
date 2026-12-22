# Manual Setup Checklist — Accounts & Credentials

_Written 2026-09-15, companion to `premiumModules.md`. Everything in this file requires you (the user) to do something outside of Claude Code — create an account, verify a business, download a credential file. Claude cannot do these steps for you. Check items off as you complete them; update this file if a step changes._

---

## 1. Firebase / FCM (push notifications) — likely partially done already

**Status per prior session notes**: code is complete and typechecked, but a real device send has never been verified. Prior sessions also noted you'd since added real credential files (`backend/cylinder-khata-fcm.json`, `App/android/app/google-services.json`) to the working tree — **confirm these are actually in place and correct before assuming this is done.**

- [ ] Confirm `google-services.json` exists at `App/android/app/google-services.json` (downloaded from Firebase Console → Project settings → General — the same Firebase project already used for App Distribution, see `App/deploy.md` §1.3). One file covers both `com.cylinderkhata.app` and `.uat` variants.
- [ ] Confirm the backend has a real Firebase service-account key configured via `FIREBASE_SERVICE_ACCOUNT_JSON` (see `backend/.env.example`, `backend/backend.md` §19). File path noted in a prior session: `backend/cylinder-khata-fcm.json` — **verify it's gitignored** (`git check-ignore backend/cylinder-khata-fcm.json` should print the path).
- [ ] Build the app with real credentials present and send yourself a test notification (any notification-triggering action — e.g. assign an order) to confirm push actually lands on a real device.
- [ ] Set real hosted UAT/PROD URLs in `App/android/app/build.gradle` (currently placeholders per `App/app.md` §6) once those domains exist.

**If any of the above is missing**, this blocks nothing in Delivery Pro (Phase 1) but should be resolved before Communication Pro (Phase 2) ships, since push is one of its two channels.

---

## 2. WhatsApp Business Platform — needed for Communication Pro (Phase 2)

This is the biggest new external dependency in the roadmap. Start this early — Meta's business verification step can take several days, and you don't want it blocking Phase 2 development.

### 2a. Decide: Direct Meta Cloud API vs. a BSP (Business Solution Provider)

Both routes sit on top of the same underlying Meta WhatsApp Business Platform and both require the Meta Business Manager setup below. The difference is who you build against:

| | Direct Meta Cloud API | BSP (AiSensy / Interakt / WATI / Gupshup / Twilio / 360dialog) |
|---|---|---|
| Cost | Meta's per-conversation pricing only, no markup | Meta's pricing + the BSP's subscription/markup |
| Setup complexity | You build the webhook, template submission via Graph API, retries yourself | BSP gives you a dashboard UI for templates, often a simpler REST API, handles some retry/queueing for you |
| Best for | If you (or Claude) are comfortable maintaining the integration directly and want lowest cost | If you want less engineering overhead and don't mind the extra monthly cost — several BSPs (AiSensy, Interakt, WATI) specifically target small Indian businesses and are inexpensive |

**Recommendation**: since the architecture is being built as a `WhatsAppProvider` abstraction either way (per `premiumModules.md` §5), you can start with a BSP for faster time-to-market and switch to direct Meta Cloud API later without touching business logic — only the provider implementation changes. Decide based on your budget comfort; either works with the planned architecture.

### 2b. Steps common to both routes

- [ ] **Meta Business Manager account**: go to https://business.facebook.com, create a Business Manager account for your company if you don't already have one (uses your existing Facebook account to create it, but it's a separate business identity).
- [ ] **Meta Developer account + App**: go to https://developers.facebook.com, create a developer account, then create a new App (type: "Business"). Add the **WhatsApp** product to the app from the App Dashboard.
- [ ] **WhatsApp Business Account (WABA)**: when you add the WhatsApp product, Meta provisions a WABA and gives you a **free test phone number** for development — you can start sending test messages to up to 5 verified recipient numbers immediately, no business verification needed yet.
- [ ] **Get a permanent access token**: the default token in the App Dashboard's WhatsApp quickstart is temporary (24h). Go to Business Settings → Users → System Users, create a System User, assign it to your WhatsApp app with `whatsapp_business_messaging` permission, and generate a permanent token. Store this in the backend as an env var (never commit it — follow the same `.gitignore` pattern already used for the Firebase credentials).
- [ ] **Business verification** (needed before you can add a real production phone number and increase messaging limits beyond the small test tier, and to show a verified business name to recipients): in Business Settings → Business Info → Security Center, submit your business documents (registration certificate, GST certificate, etc. — whatever Meta requests for an Indian business). This step is the one most likely to take multiple days — start it as soon as Phase 2 begins.
- [ ] **Register your real business phone number** (once verified): in the WhatsApp product's Phone Numbers section, add and verify the number customers will see messages from. This number cannot already be active on the regular WhatsApp/WhatsApp Business consumer app.
- [ ] **Message templates**: every transactional message type (order confirmation, delivery OTP, invoice, payment reminder, udhar reminder, delivery delay notice, etc.) needs a pre-approved template submitted via the Graph API or Meta Business Manager's template UI, categorized as **"Utility"** (not "Marketing" — utility templates are cheaper and don't require the same opt-in as marketing). Approval typically takes a few hours to 1–2 days per template. Plan to submit all Phase 2 templates together, early, so approvals don't trickle-block development.
- [ ] **Webhook endpoint**: Meta needs a public HTTPS URL on your backend to POST delivery/read-receipt status updates to. This requires the backend to already be deployed somewhere with a stable public URL — confirm your production/UAT hosting is ready before wiring this up (relevant since `App/app.md` §6 notes hosted UAT/PROD URLs are still placeholders as of this writing).

### 2c. If you choose a BSP instead of direct Meta Cloud API

- [ ] Sign up with your chosen BSP (e.g. https://www.aisensy.com, https://www.interakt.shop, https://www.wati.io, https://www.gupshup.io, https://www.360dialog.com, or Twilio's WhatsApp API at https://www.twilio.com) — they'll walk you through linking your Meta Business Manager/WABA to their platform (this reuses the Business Manager account from step 2b, not a separate one).
- [ ] Get your BSP-issued API key and store it as a backend env var, same as above.
- [ ] Template submission usually happens through the BSP's own dashboard rather than raw Graph API calls — follow their UI.

### 2d. Compliance note (worth keeping in mind, not a blocking step)

Meta's utility-template category (order/delivery/payment notifications tied to something the customer already did — placing an order, having a due payment) generally doesn't require a separate opt-in checkbox the way marketing messages do, but customers can still block/report your business number, and repeated low-quality-rated sends can get a number's messaging tier throttled. Keep messages strictly transactional in Phase 2 (no promotional content) to protect the account's quality rating — promotional sends belong to Engagement Pro later, deliberately deprioritized.

---

## 3. Maps / Routing API — not needed yet, decide later

Not required for Delivery Pro Phase 1 (smart-assignment recommendation only needs straight-line distance, already computed in-process with no external dependency). Only relevant if/when route optimization (Delivery Pro P3) gets scheduled. When that time comes, evaluate:

- **Google Maps Platform** (Directions API / Distance Matrix API) — needs a Google Cloud account with billing enabled, an API key restricted to your backend's IP/domain, pay-per-request pricing.
- **Self-hosted OSRM** (open-source routing engine) — free API cost, but needs a server to run it and periodic map-data updates.

No action needed now — this is here so it isn't forgotten when Phase 1's route-optimization stretch goal comes up.

---

## 4. Payment Gateway — not needed for any of the 5 modules' core scope

Razorpay/PayU integration is listed in `futureImprovement.md` as a pending backlog item for **customer-facing online prepayment**, and would also be the natural path to **automated add-on subscription billing** later. Neither is required by Delivery Pro, Communication Pro, Managing Pro, or Intelligence Pro as scoped in `premiumModules.md` — add-on assignment stays manual via the utility portal. No action needed now; revisit only if/when self-serve billing becomes a real requirement.

---

## 5. Naming decision — not a credential, but still an open "you must decide" item

Per `CLAUDE.md` §6 item 2 and `todo.md`: confirm whether "CylinderKhata" applies only to the mobile app or the whole platform, and whether "GasFlow Pro" naming applies anywhere. Per your latest instruction, the project name for now is **CylinderKhata** — noting this here so it's not re-litigated in a future session; update this line if that changes.

## PII encryption (DPDP): keys and rollout, once per database

1. Paste the database URL, including the database name, into `backend/.env.migrate` (gitignored).
2. In `backend/`, run `npm run pii:migrate`. It checks, backs up the whole database to `~/cylinderkhata-db-backups/`, waits for you to deploy, encrypts, then verifies.
   - `-- --check` is read-only. `-- --undo` decrypts in place, for going back to the old backend.
   - Keys: it reuses `backend/.env`'s keys for the same database, and creates new ones for any other.
3. At the deploy pause, set the three `PII_` values on the host **before** deploying. Existing users can't log in between the deploy and the encryption.
4. **Back the keys up in a password manager.** If they are lost, encrypted customer data can't be recovered.
5. Every backend on the same database must use the same keys.
6. After checking the live app, delete the backup (it holds unencrypted data) and `.env.migrate`.
7. Rotation: add `k2` to the JSON, set the active id to `k2`, and keep `k1` so old values still decrypt. Never change `PII_BLIND_INDEX_KEY` without recomputing the hashes.

## Platform admin and demo agency (once per database)
1. In `backend/`, run `npm run db:setup`. Paste the database URL when it asks. It asks before every change.
2. For the live database it also wants the three `PII_` values from the backend host.
3. After version 2 is live, run it once more and let it remove the old indexes.
4. Let it turn off `hitesh@cylinderkhata.internal` and `admin@demo-agency.test`: their first passwords were in the public repo.

## Copy of the database (once a week, and before every release)
1. In `backend/`, run `npm run db:export`. Paste the database URL. Press Enter for the whole database, or type one agency's id.
2. It only reads. The files land in `backend/exports/` (never in git). Move them to a safe place.
3. Keep the three `PII_` keys with them, or the personal data in the files can't be read.
4. It also shows how much of Atlas' free 512 MB is used. Plan a paid tier at about 400 MB.
5. To put files back: `mongoimport --uri "<url>" --collection orders --file orders.jsonl`, once for each file, into an empty database.

## Error reports with Sentry (once)
1. Make a free account at sentry.io (Developer plan: 5,000 errors a month, one user). Pick the EU data region if it offers one.
2. Make two projects: "Node.js" for the backend and "Browser JavaScript" for the website. Copy the DSN of each.
3. On Render set `SENTRY_DSN` to the first. On Vercel set `NEXT_PUBLIC_SENTRY_DSN` to the second, then deploy again.
4. In each project, Settings > Security & Privacy: turn on "Prevent Storing of IP Addresses".
5. No DSN, no reports. Nothing else changes.

## Demo requests and prices (once per environment)
- [ ] On the backend host set `TRUST_PROXY_HOPS` to the number of proxies in front of it (Render: 1). Without it every visitor shares one rate limit.
- [ ] Set `DEMO_REQUEST_EMAIL` to get an email for each new demo request. The email has no personal data. Without it, requests still show in the platform portal.
- [ ] In `/utility/plans`: Growth = one time, ₹15,000, yearly maintenance ₹3,000. Free = 1 godown, 1 agent, 10 customers, 30 orders a month.
- [ ] In `/utility/add-ons`: Delivery Pro ₹8,000, Managing Pro ₹5,000, Intelligence Pro ₹3,000, all annual. Turn off a separate Live Tracking add-on.
- [ ] For each agency already on Growth, set the maintenance date on its page in `/utility/agencies`.

## Legal pages and account deletion (before the Play Store release)
1. Fill every value in `frontend/src/constant/legal.ts`. An empty one shows as "to be added" and keeps the Draft banner on the page.
   Company, city and email are filled; the address still needs the street and PIN code.
   Once the text is final, set `LEGAL_VERSION` in the same file to that date. Everyone who agreed to the draft is then asked again.
2. Have a lawyer read `/privacy` and `/terms`. Claude drafted them; nobody has reviewed them.
3. In Play Console, use `https://<site>/privacy` as the privacy policy and `https://<site>/delete-account` as the account deletion link.
4. The support email in `legal.ts` receives deletion requests from people who can't sign in. Someone must read it.
   For support on WhatsApp, put the mobile number in `SUPPORT_WHATSAPP` in the same file. It is public. While it is empty, "Contact support" opens an email.
5. Owner deletion requests appear on the platform Overview. The alert email goes to `DEMO_REQUEST_EMAIL`.
6. Database backups still hold deleted people until they expire. `/delete-account` says so without naming a period, so set a backup expiry and don't keep copies forever.
