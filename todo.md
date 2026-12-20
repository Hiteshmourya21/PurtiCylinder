# todo: current work state
_Keep this at 40 lines or fewer. Use the Now / Next / Blocked format only, with no narrative; history goes in `docs/work-logs/`. Pre-2026-12 history is in `docs/archive/todo-2026-09.md`._

## Now
- **Phase 1.1: PII encryption (DPDP).** Merged to `main`; `purticylinder_dev` migrated. Steps for any other database: `manualSetup.md`.
- **UI revamp:** design approved (2026-12-20), being built on `feature/ui-revamp`; merge to `main` only when complete. Built: D-9 (complete a part delivery, cancel fix), D-8 (extra cylinders), the new look, the agent screens, Today, order detail, the customer portal, the remaining admin and platform pages, the landing pages and platform overview; still to try on a real database and a real phone. Next: `ui-spec.md` section 6 step 8 (day close, dispatch, search).

## Next (Phase 1: ship-blocking; see `ROADMAP.md`)
- DPDP and Play Store compliance:
  - privacy policy and terms pages (then link them from the landing page and the demo form)
  - account deletion (in-app + public URL)
  - consent at signup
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
- PII rollout: `purticylinder_dev` is encrypted (2026-12-13). Still to do: confirm live login, back up the keys, delete the unencrypted backup, and migrate `purticylinder` if a backend uses it (Q-4).
- New app build with `PrintModule.kt` (needs a successful local Gradle build; the last one crashed from low RAM).
- Backend hosting: move from Netlify to Render (Netlify can't run a Node server). Check Render's GitHub app has access to the repo.

## Known follow-ups (not scheduled)
- No push notification when a manager *submits* an approval request (circular-module cut).
- `udharManagement` is UI-hidden only and `pushNotifications` isn't enforced (`featureGating.md`).
- Free-text notes and order-event metadata may contain names: decide whether to encrypt them (register Q-2).
