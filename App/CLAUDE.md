# App/: CylinderKhata Android shell, working rules
Deep reference: `app.md`. Deploy: `deploy.md` + `scripts/`.

- **A thin WebView shell around the web frontend.** All features belong in `frontend/`. Native code is only for things a WebView can't do:
  - push (FCM)
  - token persistence
  - AppState
  - printing (`PrintModule.kt`)
  - saving and sharing files (`FileModule.kt`)
- **A new thing the page can ask for** needs a name in `FEATURES` (`src/config/appConfig.ts`), because installed apps are older than the website.
- **Bridge protocol:** `src/bridge/nativeBridge.ts` must match `frontend/src/utils/nativeBridge.ts` by hand. Android delivers native→web messages on `document`, not `window`.
- **Native modules** are legacy `ReactContextBaseJavaModule` classes registered in `AppConfigPackage.kt`. A native change needs a new app build; a web change doesn't.
- **Secrets are gitignored**, and the build script needs them on disk:
  - `android/app/cylinderkhata-release.jks`
  - `android/keystore.properties`
  - `android/app/google-services.json`
- **Builds:** the machine has ~8 GB RAM.
  - Never run a second Gradle build in parallel, because the daemon gets OOM-killed.
  - Don't edit `App/` files or switch branches mid-build.
- **Version:** bump `version` / `androidVersionCode` in `package.json` for every release.
