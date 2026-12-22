# todo: current work state
_Keep this at 40 lines or fewer. Use the Now / Next / Blocked format only, with no narrative; history goes in `docs/work-logs/`. Pre-2026-12 history is in `docs/archive/todo-2026-09.md`._

## Now
- **Phase 1.1: PII encryption (DPDP).** Merged to `main`; `purticylinder_dev` migrated. Steps for any other database: `manualSetup.md`.
- **UI revamp:** tested by the user in the browser, merged to `main` and live on Vercel and Render (2026-12-20). Both deploy on a push to `main`.

## Next (Phase 1: ship-blocking; see `ROADMAP.md`)
- **V2 sprint (2x usage to 4 Jan):** items in `docs/v2-backlog.md`, cloud-session prompt in `docs/v2-cloud-prompts.md`; PRs go into `v2-new-feature`, never `main` (D-22).
- UI revamp, check on a real phone: order to delivery with OTP, part delivery, extra cylinders, agent handover and day close, dispatch drag with a mouse, demo request and its email, Call and Navigate in the app
- DPDP and Play Store compliance (**on hold until the user decides to publish, D-19**; testing goes through Firebase until then):
  - privacy, terms, account deletion and consent at first sign-in are on `main`; delete one test account of each role on the dev database
  - Data Safety answers
- Production hardening:
  - Sentry (backend + frontend)
  - check auth rate limits
  - Atlas backup routine
  - Render health check `/api/health`
  - GitHub Actions CI
- Verification sweep:
  - browser walkthrough of the unverified features (archived todo items 14–20)
  - push display on a real device
  - print on device (PrintModule, commit 8bcca8b)

## Blocked / waiting on user
- On hold (D-19): legal pages show as drafts until `frontend/src/constant/legal.ts` is filled and a lawyer has read them (Q-6, `manualSetup.md`).
- PII rollout: the live backend uses `purticylinder_dev`, which is encrypted. Still to do: back up the keys and delete the unencrypted backup.
- New app build with `PrintModule.kt` (needs a successful local Gradle build; the last one crashed from low RAM).
- Prices: check the live plans and add-ons against `manualSetup.md` (Demo requests and prices).

## Known follow-ups (not scheduled)
- No push notification when a manager *submits* an approval request (circular-module cut).
- `udharManagement` is UI-hidden only and `pushNotifications` isn't enforced (`featureGating.md`).
- Free-text notes and order-event metadata may contain names: decide whether to encrypt them (register Q-2).
