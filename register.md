# Register: questions, assumptions, decisions, customer asks
_One line per item, with a stable ID. Don't guess on an open Q: ask the user, then move it to D-._
_Prefixes: Q = open question, A = assumption in use, D = decision, C = customer or marketing ask._

## Open questions
- Q-1: Product naming. "CylinderKhata" (app) vs "GasFlow Pro" (platform): which name goes on the landing page and Play listing?
- Q-2: Should free-text notes (order events, ledger, manager audit summaries, notification text) that may contain names also be encrypted?
- Q-3: Pricing: what are the plan prices and add-on prices for the pricing page?
- Q-4: Which database does the deployed backend use? A production-style env pointed at `purticylinder_dev`. Backfilling a DB that old code still uses breaks email login there.

## Assumptions
- A-1: The production DB holds test/demo data only, so the PII backfill needs no zero-downtime migration (user, 2026-12-13).
- A-2: Login is by email only, so a phone number is never used as a login identifier.

## Decisions
- D-1 (2026-12-13): Adopt `E:\zero7`'s **process/docs system only** (register, work logs, module CONTEXT.md, templates). No code is copied, because it's a different stack.
- D-2 (2026-12-13): PII scope covers user email, phone, address, location and currentLocation, plus attendance clock-in/out locations. **Names stay plaintext** so free-text name search keeps working.
- D-3 (2026-12-13): Search after encryption matches name by regex, and email or phone by exact match only (HMAC blind index).
- D-4 (2026-12-13): Backend hosting moves to Render (Netlify can't run a long-lived Node/Socket.IO server).
- D-5 (2026-12-13): The marketing agency needs, first: landing + pricing page, a demo agency with data, and the production app on the Play Store.

## Customer / marketing asks
_(none yet: log every request from a pilot agency or the marketing team here)_
