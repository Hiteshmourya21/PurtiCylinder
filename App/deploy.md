# CylinderKhata — Deploy Guide (Firebase App Distribution + Play Store)

This documents how to ship an Android build of the shell in `App/`. It assumes you've already read `App/app.md` for what this project is. Two destinations exist:

- **Firebase App Distribution** — fast, no review, for internal/UAT testers. Used for both the `uat` flavor (always) and the `prod` flavor (when you want testers on a prod-pointed build before it goes public).
- **Play Store** — the public release, `prod` flavor only, reviewed by Google.

Every command below is run from `App/` (this folder) unless stated otherwise.

## 1. One-time setup

Do these once per machine/environment, not per release.

### 1.1 Install dependencies

```
npm install
```

This pulls in `firebase-tools` and `googleapis`, added specifically for the deploy scripts in `scripts/`.

### 1.2 Release signing (required before any release build)

The `debug`/`release` build types both currently fall back to the checked-in `debug.keystore` unless a real release keystore is configured — that fallback is fine for a local sanity build, but **not acceptable for Firebase-to-real-testers or Play Store**, since Play Store expects a consistent upload key across releases.

1. Generate a real upload keystore (do this once, keep it forever — losing it means you can't update the app under the same key without Play's key-reset process):
   ```
   keytool -genkey -v -keystore cylinderkhata-release.jks -alias cylinderkhata -keyalg RSA -keysize 2048 -validity 10000
   ```
   Run this from `App/android/app/` so the file ends up next to `build.gradle`, or anywhere else as long as you reference the right path in the next step.
2. Copy the template and fill in real values:
   ```
   cp android/keystore.properties.example android/keystore.properties
   ```
   Edit `android/keystore.properties` — `storeFile` (relative to `android/`), `storePassword`, `keyAlias`, `keyPassword`.
3. **Never commit `keystore.properties` or the `.jks`/`.keystore` file** — both are gitignored already. If either leaks, treat the key as compromised and start Play's key-reset process.

Once this file exists, `assembleXRelease`/`bundleXRelease` builds are signed with it automatically — nothing else to configure.

### 1.3 Firebase App Distribution

1. In the [Firebase console](https://console.firebase.google.com), create (or reuse) a project, then register **two** Android apps under it — one per flavor, since they have different application ids:
   - `com.cylinderkhata.app.uat` (the `uat` flavor)
   - `com.cylinderkhata.app` (the `prod` flavor)
2. From each app's **Project settings → General → Your apps**, copy its **App ID** (looks like `1:1234567890:android:abcdef...`).
3. Under **App Distribution → Testers & Groups**, create a tester group (e.g. `testers`) and add tester emails.
4. Authenticate the CLI, either:
   - Interactively, once per machine: `npx firebase login` — fine for a personal dev machine.
   - Or non-interactively (CI, or if you'd rather not use a personal login): create a Google Cloud service account with the **Firebase App Distribution Admin** role, download its JSON key, and set `GOOGLE_APPLICATION_CREDENTIALS` to its path before running deploy commands.
5. Set the environment variables the deploy script reads (see §3 below) — put them in your shell profile or an untracked `.env`-style file you source yourself; nothing here reads a `.env` file automatically.

### 1.4 Play Store

The Android Publisher API **cannot create an app's first release on a track** — Google requires the very first upload to any app (and to internal testing specifically, the first time) to go through the Play Console UI by hand. Do that once manually before ever using `deploy:playstore`.

1. Create the app listing in [Play Console](https://play.google.com/console) if it doesn't exist yet, and complete the store listing / content rating / data safety sections enough to allow a release.
2. Enable the **Google Play Android Developer API** for a Google Cloud project linked to your Play Console account.
3. In Play Console → **Users and permissions**, invite a service account (create one in Google Cloud IAM first) and grant it **Release manager** access (or broader) scoped to this app.
4. Download that service account's JSON key and set `PLAY_STORE_SERVICE_ACCOUNT_JSON` to its path.
5. Manually upload one AAB through the Play Console UI to the **internal testing** track to bootstrap the app's release history. After that, `deploy:playstore` can take over.

## 2. Version bump (do this before every release)

`package.json`'s `version` (semver) and `androidVersionCode` (a plain incrementing integer, what Play Store actually requires to strictly increase) are the **only** source of truth for the app's version — `android/app/build.gradle` reads both of them at build time. Never hand-edit `versionCode`/`versionName` in `build.gradle`.

```
npm run version:bump patch   # or: minor / major
```

This bumps `version` (e.g. `1.0.0` → `1.0.1`) and always increments `androidVersionCode` by exactly 1, regardless of bump size — Play Store doesn't care about the jump's magnitude, only that it strictly increases release over release. Commit the resulting `package.json` change as part of your release commit.

## 3. Environment variables reference

| Variable | Used by | Required for | Notes |
|---|---|---|---|
| `GOOGLE_APPLICATION_CREDENTIALS` | `firebase-tools` (via `deploy-firebase.js`) | Non-interactive Firebase auth | Path to a service-account JSON with "Firebase App Distribution Admin". Skip if you're using `firebase login` interactively instead. |
| `FIREBASE_APP_ID_UAT` | `deploy-firebase.js uat` | `deploy:firebase:uat` | The `uat` flavor's Firebase Android App ID (§1.3). |
| `FIREBASE_APP_ID_PROD` | `deploy-firebase.js prod` | `deploy:firebase:prod` | The `prod` flavor's Firebase Android App ID (§1.3). |
| `FIREBASE_TESTER_GROUPS` | `deploy-firebase.js` | optional | Comma-separated tester group aliases. Defaults to `testers`. |
| `RELEASE_NOTES` | `deploy-firebase.js` | optional | Shown to testers in the Firebase App Distribution app. Defaults to a generic message. |
| `PLAY_STORE_SERVICE_ACCOUNT_JSON` | `deploy-playstore.js` | `deploy:playstore` | Path to the Play Console service-account key (§1.4). |
| `PLAY_STORE_TRACK` | `deploy-playstore.js` | optional | `internal` (default) / `alpha` / `beta` / `production`. |

## 4. Step-by-step: distribute a UAT build to testers

```
npm run version:bump patch      # skip if this is a re-test of the same version
npm run deploy:firebase:uat
```

`deploy:firebase:uat` builds `assembleUatRelease` and uploads the resulting APK to the `uat` Firebase app. Testers in the configured group get a notification/email with an install link.

## 5. Step-by-step: distribute a prod-pointed build to testers (pre-Play-Store)

```
npm run deploy:firebase:prod
```

Same as above, but builds `assembleProdRelease` (pointed at the real prod `WEB_BASE_URL`) and uploads to the `prod` Firebase app. Useful for a final sanity check against production before pushing to Play Store.

## 6. Step-by-step: release to Play Store

```
npm run version:bump patch      # every Play Store upload needs a new androidVersionCode
npm run deploy:playstore
```

`deploy:playstore` builds `bundleProdRelease` (an `.aab`, what Play Store requires for new apps) and uploads it via the Android Publisher API to the `internal` track by default. Promote it to a wider track either from the Play Console UI, or by re-running with a track argument:

```
node scripts/deploy-playstore.js production
```

(Google's own review/rollout process still applies for `production`; this only handles the upload.)

## 7. Building without deploying

Useful for a manual install/sanity check on a connected device, or to hand an APK to someone directly:

```
npm run build:uat:debug        # unsigned-for-release, fastest, for local dev
npm run build:uat:release      # signed with the release keystore
npm run build:prod:debug
npm run build:prod:release
npm run build:prod:bundle      # .aab, prod release — what Play Store needs
```

Each prints the exact output path on success (under `android/app/build/outputs/`).

## 8. Troubleshooting

- **"Missing FIREBASE_APP_ID_UAT" / "...PROD"** — set the env var per §3; get the value from Firebase console → Project settings → General → Your apps.
- **"Build artifact not found"** — the `deploy:*` npm scripts build first automatically; if you're running a `deploy-*.js` script directly, run the matching `build:*` script first.
- **Play Store upload fails with a permissions error** — the service account needs "Release manager" (or broader) access to this specific app in Play Console → Users and permissions, and the Android Publisher API must be enabled on the linked Google Cloud project.
- **"versionCode X has already been used"** — someone already uploaded that `androidVersionCode`; run `npm run version:bump patch` again before retrying.
- **Release build installs but looks unsigned/debug-flavored** — `android/keystore.properties` doesn't exist yet, so the release build type silently fell back to the debug keystore (§1.2). This is expected on a fresh checkout, but must be fixed before shipping anywhere real.
