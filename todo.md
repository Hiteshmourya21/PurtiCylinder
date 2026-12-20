# todo: current work state
_Keep this at 40 lines or fewer. Use the Now / Next / Blocked format only, with no narrative; history goes in `docs/work-logs/`. Pre-2026-12 history is in `docs/archive/todo-2026-09.md`._

## Now
- **Phase 1.1: PII encryption (DPDP).** Merged to `main`; `purticylinder_dev` migrated. Steps for any other database: `manualSetup.md`.
- **UI revamp:** every step of `ui-spec.md` section 6 is built on `feature/ui-revamp`, not merged. Before merging: try it on the dev database and a real phone (below), then the user decides.

## Next (Phase 1: ship-blocking; see `ROADMAP.md`)
- UI revamp, first check on real data and a real phone: order to delivery with OTP, part delivery, extra cylinders, agent handover and day close, dispatch drag with a mouse, demo request and its email, Call and Navigate in the app
- DPDP and Play Store compliance (**on hold until the user decides to publish, D-19**; testing goes through Firebase until then):
  - privacy, terms, account deletion and consent at first sign-in are built on `feature/ui-revamp`; delete one test account of each role on the dev database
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
- PII rollout: `purticylinder_dev` is encrypted (2026-12-13). Still to do: confirm live login, back up the keys, delete the unencrypted backup, and migrate `purticylinder` if a backend uses it (Q-4).
- New app build with `PrintModule.kt` (needs a successful local Gradle build; the last one crashed from low RAM).
- Backend hosting: move from Netlify to Render (Netlify can't run a Node server). Check Render's GitHub app has access to the repo.

## Known follow-ups (not scheduled)
- No push notification when a manager *submits* an approval request (circular-module cut).
- `udharManagement` is UI-hidden only and `pushNotifications` isn't enforced (`featureGating.md`).
- Free-text notes and order-event metadata may contain names: decide whether to encrypt them (register Q-2).
