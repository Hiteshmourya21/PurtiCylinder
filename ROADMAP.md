# ROADMAP: from personal project to sellable product
_Set 2026-12-13. Each phase gets its own plan-mode session when it starts. Reorder only on real agency feedback, and log that feedback as C- items in `register.md`._

**Goal:** ship a production Play Store app plus a landing/pricing page and a demo agency for the marketing team, then get 1–2 pilot agencies.

## Phase 0: Project reset ✅ (2026-12-13)
Lean docs:
- `CLAUDE.md` hierarchy
- short `todo.md`
- `register.md`
- `docs/work-logs/`
- templates
- the old history archived

## Phase 1: Ship-blocking (~2 weeks)
1. **PII encryption (DPDP).**
   - AES-256-GCM with key rotation for user email, phone, address and locations, and for attendance locations.
   - HMAC blind index for exact email/phone lookup; names stay plaintext.
   - Remove PII from logs.
   - Backfill script.
2. **DPDP and Play Store compliance:**
   - privacy policy and terms pages (built 2026-12-20; some operator details and legal review pending)
   - account deletion, in-app and through a public `/delete-account` URL (Play requires this; built 2026-12-20)
   - consent at first sign-in (built 2026-12-20)
   - data-export request
   - Data Safety form answers recorded in `manualSetup.md`
3. **Production hardening:**
   - Sentry (free tier) on backend and frontend
   - auth rate limits confirmed
   - Atlas backup/export routine
   - Render health check on `/api/health`
   - GitHub Actions CI: typecheck, lint, jest, build
4. **Verification sweep:**
   - browser and device walkthrough of the unverified features
   - push display on a real device
   - in-app print
   - fix whatever breaks

## Phase 2: Sales-ready (~2–3 weeks)
1. **Public face:**
   - a landing page at `/` (today it is a blank redirect)
   - a pricing page that reads `Plan`/`AddOn` from the API
   - a "Request demo" form that emails the platform owner
2. **Demo agency:**
   - a seed script that creates a realistic agency with 60 days of history
   - a one-command **reset**, so the marketing team can demo live on a phone
3. **Onboarding wizard** for a new agency: cylinder types, prices, warehouse, first agent.
4. **UI polish:**
   - type and spacing scale, richer tokens
   - per-portal `loading.tsx`, `error.tsx` and `not-found.tsx`
   - a shared `EmptyState` everywhere
   - dashboard redesign: KPI cards, lazy charts
   - consistent page headers
   - a design-token lint script
5. **Play Store production release:**
   - listing and screenshots
   - internal → closed → production tracks (`App/deploy.md`)

## Phase 3: Performance (~1 week, measured before and after)
- Compound indexes: orders, attendance, notifications and order-events (agency + status/date).
- Cache `hasFeature()` per agency with a short TTL; invalidate when the plan or add-ons change.
- Remove polling where sockets already invalidate the data.
- Replace the `limit: 200/500` pickers with server-side typeahead.
- Fix the N+1 loops:
  - `orders.service.ts` agent suggestions
  - `intelligence-report.service.ts`
  - `attendance.service.ts`: use bulkWrite
  - `delivery-sla.service.ts`
- `next/dynamic` for recharts.
- Metrics: p95 API latency (Sentry), mobile Lighthouse score.

## Phase 4: Sellability features (confirm order with pilot agencies)
1. **GST-compliant invoices** (GSTIN, HSN, tax split).
2. **WhatsApp:** udhar reminders and invoice share. Start with `wa.me` links, then the Business API once someone pays.
3. **Razorpay subscription billing** with self-serve plan upgrade.
4. Customer re-order through a shared link or QR code.
5. Agent incentives (Managing Pro P2).

## Phase 5: Scale (only after 2–3 paying agencies)
- Own server with Docker Compose and Redis.
- BullMQ workers for SLA cron, reports, notification and push fan-out.
- Socket.IO Redis adapter.
