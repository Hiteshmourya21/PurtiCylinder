# todo: current work state
_Keep this at 40 lines or fewer. Use the Now / Next / Blocked format only, with no narrative; history goes in `docs/work-logs/`. Pre-2026-12 history is in `docs/archive/todo-2026-09.md`._

## Now
- **Phase 1.1: PII encryption (DPDP).** Code done and tested on `feature/pii-encryption`; not merged or rolled out. Rollout steps: `manualSetup.md`.

## Next (Phase 1: ship-blocking; see `ROADMAP.md`)
- DPDP and Play Store compliance:
  - privacy policy and terms pages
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
- PII rollout: create and back up the keys, confirm which DB the deployed backend uses (Q-4), then merge, deploy and backfill.
- New app build with `PrintModule.kt` (needs a successful local Gradle build; the last one crashed from low RAM).
- `App/package.json` version bump (1.0.0 / versionCode 8) is uncommitted. Commit it with the release.
- Backend hosting: move from Netlify to Render (Netlify can't run a Node server). Check Render's GitHub app has access to the repo.

## Known follow-ups (not scheduled)
- No push notification when a manager *submits* an approval request (circular-module cut).
- `udharManagement` is UI-hidden only and `pushNotifications` isn't enforced (`featureGating.md`).
- Free-text notes and order-event metadata may contain names: decide whether to encrypt them (register Q-2).
