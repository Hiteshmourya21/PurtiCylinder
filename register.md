# Register: questions, assumptions, decisions, customer asks
_One line per item, with a stable ID. Don't guess on an open Q: ask the user, then move it to D-._
_Prefixes: Q = open question, A = assumption in use, D = decision, C = customer or marketing ask._

## Open questions
- Q-1: Product naming. "CylinderKhata" (app) vs "GasFlow Pro" (platform): which name goes on the landing page and Play listing?
- Q-2: Should free-text notes (order events, ledger, manager audit summaries, notification text) that may contain names also be encrypted?
- Q-6: Still needed for the legal pages: full street address, grievance officer, server company, database region, refund terms, court city, effective date. Also confirm the drafted liability limit, the 18+ rule and the split of responsibility between agency and platform. (Given 2026-12-20: VIZWORLDS, Bhilai, vijay@vizworlds.com.)

## Assumptions
- A-1: The production DB holds test/demo data only, so the PII backfill needs no zero-downtime migration (user, 2026-12-13).
- A-2: Login is by email only, so a phone number is never used as a login identifier.

## Decisions
- D-1 (2026-12-13): Adopt `E:\zero7`'s **process/docs system only** (register, work logs, module CONTEXT.md, templates). No code is copied, because it's a different stack.
- D-2 (2026-12-13): PII scope covers user email, phone, address, location and currentLocation, plus attendance clock-in/out locations. **Names stay plaintext** so free-text name search keeps working.
- D-3 (2026-12-13): Search after encryption matches name by regex, and email or phone by exact match only (HMAC blind index).
- D-4 (2026-12-13): Backend hosting moves to Render (Netlify can't run a long-lived Node/Socket.IO server).
- D-5 (2026-12-13): The marketing agency needs, first: landing + pricing page, a demo agency with data, and the production app on the Play Store.
- D-6 (2026-12-20): New visual direction: dark shell, white cards, burnt orange primary, blue links. Reference: `docs/design/prototype/index.html`; build rules: `docs/design/ui-spec.md`. Adds day close, dispatch board and global search; udhar collections and re-order are left out for now.
- D-7 (2026-12-20): Day close and global search are on every plan; the dispatch board needs `deliveryPro`.
- D-8 (2026-12-20): An agent may load more than the order only if the agency allows it: exact order only (default), with admin/manager approval, or freely. Extra is truck stock, never billed to the order.
- D-9 (2026-12-20): An admin (or permitted manager) can complete a part-delivered order, e.g. 8 of 10. The bill covers what was delivered.
- D-10 (2026-12-20): Add-on prices: Delivery Pro ₹8,000/year with Live Tracking included (not sold separately), Managing Pro ₹5,000/year, Intelligence Pro ₹3,000/year.
- D-11 (2026-12-20): Admins and managers also use the Android app, so admin screens must work fully at phone size.
- D-12 (2026-12-20): Growth is the base plan, ₹15,000 paid once. Free is for demos only: 1 godown, 1 agent, 10 customers, 30 orders a month. Add-ons are yearly.
- D-13 (2026-12-20): In the app the landing is one screen with sideways-sliding content and no scrolling. The web keeps the full page.
- D-14 (2026-12-20): Growth agencies pay a small yearly maintenance charge, ₹3,000, starting one year after joining.
- D-15 (2026-12-20): "Request a demo" submissions appear on a new platform Overview page, with a status for each.
- D-16 (2026-12-20, Claude's default, not yet confirmed by the user): closed demo requests are deleted after 12 months. Plan limits on agents, customers and monthly orders are now checked by the backend; an agency already above a limit keeps its records and can't add more.
- D-17 (2026-12-20, Claude's default, not yet confirmed by the user): deleting an account removes personal data but keeps orders and khata under "Deleted user". It waits while orders, udhar, cylinders or cash are open, unless the agency owner forces it. An owner's request closes the whole agency and is completed by the platform team.
- D-18 (2026-12-20, Claude's default, not yet confirmed by the user): consent is asked at each person's own first sign-in, because someone else creates most accounts. Existing users are asked too, and everyone again when `LEGAL_VERSION` changes. Platform staff are not asked.
- D-19 (2026-12-20): The remaining Play Store work (legal page details, lawyer review, Data Safety answers, data-export request) waits for a separate session, when the user decides to publish. Until then the app is tested through Firebase App Distribution.
- D-20 (2026-12-20, answers Q-4): the live backend (Render) uses the `purticylinder_dev` database. So local testing and the live site share the same data.
- D-21 (2026-12-22, user): at delivery an agent collects at most the empties the customer has on record, with no one-for-one swap. To take more, the admin first corrects the customer's count (Cylinders tab → adjust).
- D-22 (2026-12-22, user): V2 work (`docs/v2-backlog.md`) is built in Claude Code cloud sessions, one item per PR into `v2-new-feature`. `v2-new-feature` goes to `main` once, after an end-to-end test. Paid services are listed as "later" only.

## Customer / marketing asks
_(none yet: log every request from a pilot agency or the marketing team here)_
