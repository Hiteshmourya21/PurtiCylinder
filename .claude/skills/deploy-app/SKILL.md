---
name: deploy-app
description: Build and distribute the CylinderKhata Android app (Firebase App Distribution UAT/prod or Play Store). Use when the user asks to build, release, or deploy the app.
---
# Deploy the CylinderKhata app
Full guide: `App/deploy.md`. Steps:
1. **Preflight**
   - The working tree is committed except the version bump.
   - The secrets are on disk (gitignored):
     - `App/android/app/cylinderkhata-release.jks`
     - `App/android/keystore.properties`
     - `App/android/app/google-services.json`
   - `App/.env` exists for the deploy scripts.
2. **Version bump** in `App/package.json`: raise `version` and always `androidVersionCode` by +1 (`App/deploy.md` §2).
3. **Memory:** the machine has ~8 GB RAM.
   - Make sure no other Gradle or Java build is running (`./gradlew --stop` in `App/android`).
   - Ask the user to close heavy apps.
   - Never run two builds at once.
4. **Run one of these** from `App/`:
   - UAT testers: `npm run deploy:firebase:uat`
   - Prod-pointed testers: `npm run deploy:firebase:prod`
   - Play Store: `npm run deploy:playstore` (builds an AAB)
5. **If it fails:**
   - `hs_err_pid*.log` means out of memory. Free RAM and retry.
   - `ksp ... too old` and "obsolete API" lines are warnings only.
6. **After:** commit the version bump, then add a line to `docs/work-logs/<today>.md`.
Remember that web-only changes don't need an app build: they ship through a Vercel deploy.
