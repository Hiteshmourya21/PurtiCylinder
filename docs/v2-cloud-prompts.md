# Prompts for Claude Code cloud sessions (V2)
_For the owner, to start sessions from claude.ai/code or the Claude app. The items are in `docs/v2-backlog.md`._

## Starting a session
1. claude.ai/code → repo **PurtiCylinder** → branch **`v2-new-feature`**.
2. Paste the master prompt below and replace `<ID>` with an item, e.g. `V2-04`.
3. Run several sessions at once if you like; merge their PRs one at a time.
4. After merging a PR, tick the item in `docs/v2-backlog.md` yourself.

## Master prompt (copy everything in the box)

```text
Work on item <ID> from docs/v2-backlog.md in this repo (CylinderKhata, LPG agency SaaS).

Before coding:
- Read CLAUDE.md, the CLAUDE.md of the area you touch (backend/, frontend/, App/), todo.md, and the item in docs/v2-backlog.md. Read featureGating.md if the item touches a plan feature or add-on, and the module's CONTEXT.md if there is one.
- Check what already exists for this item; reuse before writing new code.
- If the item leaves a product decision open (a price, a rate, wording a customer sees), choose the safest sensible default, say so in the PR, and keep it easy to change.

Branch and scope:
- Start from v2-new-feature. Create branch v2/<ID>-<short-slug>. Open the pull request into v2-new-feature, never into main (main deploys to production).
- Only this item. No unrelated refactors or reformatting of untouched code.
- Do not edit todo.md, register.md, ROADMAP.md or docs/v2-backlog.md (parallel sessions would conflict). Put your notes in docs/work-logs/v2/<ID>.md (30 lines or fewer) and decisions in the PR description.

Rules that must hold:
- Tenancy: every query is scoped to the caller's agency; by-id fetch-then-return/mutate calls assertSameAgency().
- Gating: never hardcode a plan code; branch on resolved features/limits; the backend re-checks gated writes; update featureGating.md for any gate change.
- Errors: { success, code, message, errors? }; the backend never localizes; the frontend translates by code.
- PII (email, phone, address, locations) is encrypted: go through repositories; never log it or put it in URLs.
- Every user-facing string uses t("English") with Hindi added in frontend/src/constant/translations/hi.ts.
- Mobile-first UI (most users are on the Android app at ~360px); handle loading, empty and error states.
- No stored generated files: CSV, invoices, receipts and exports are built on demand.
- No secrets in git. New env vars go in .env.example as placeholders and in the PR's "owner setup" list.

Verify before opening the PR (run from the right folder, fix what fails):
- backend: npx tsc --noEmit && npx jest --runInBand
- frontend: npx tsc --noEmit -p . && npx eslint src && npx next build
- App/: npx tsc --noEmit && npx jest (a Gradle build isn't possible in the cloud: say so in the PR)
- Add or update tests for backend logic you change.

PR description:
- What changed and why (plain words), files touched.
- How it was verified, and plainly what was NOT verified (real phone, real database, secrets you don't have).
- Owner setup needed (env vars, settings, scripts to run), or "none".
```

## One-line follow-ups
Use these inside a running session when needed:
- "The checks failed in CI: read the log, fix it, push again."
- "Keep the PR to this item only; move the extra change to a note in the PR description."
- "Rebase your branch on the latest v2-new-feature and fix conflicts."

## Item quick list
V2-01 WhatsApp share buttons · V2-02 UPI QR · V2-03 Share invoice · V2-04 Refill due list · V2-05 Re-order link/QR · V2-06 Demo seed and reset · V2-07 Onboarding wizard · V2-08 Landing prices from API · V2-09 PWA · V2-10 Daily summary email · V2-11 Hindi coverage · V2-12 Invite customers · V2-13 Customer statement · V2-14 GST invoice · V2-15 Customer import · V2-16 Expenses and profit · V2-17 Nearest-next order · V2-18 Delivery rating · V2-19 Money activity history · V2-20 CI · V2-21 Payment above ₹0 (backend) · V2-22 Enforce udhar gate · V2-23 Enforce push gate · V2-24 Sentry · V2-25 Waking-up screen · V2-26 Rate limits · V2-27 Approval push · V2-28 Download my data · V2-29 DB export · V2-40–45 Performance · V2-50–57 Polish · V2-60–67 Android app polish (build locally)
