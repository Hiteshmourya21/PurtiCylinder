#!/usr/bin/env node
'use strict';

// Uploads the already-built release APK for one flavor to Firebase App
// Distribution. Run via `npm run deploy:firebase:uat` / `:prod` — those
// build first, so this script only ever uploads a fresh artifact.
//
// Auth: either `npx firebase login` once (interactive, fine for a personal
// machine), or set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON
// with the "Firebase App Distribution Admin" role (non-interactive — see
// App/deploy.md).
//
// Usage: node scripts/deploy-firebase.js <uat|prod>

const { spawnSync } = require('child_process');
const fs = require('fs');
const { apkPath } = require('./artifactPaths');

const flavor = (process.argv[2] || '').toLowerCase();
if (!['uat', 'prod'].includes(flavor)) {
  console.error('Usage: node scripts/deploy-firebase.js <uat|prod>');
  process.exit(1);
}

const appIdEnvVar = flavor === 'uat' ? 'FIREBASE_APP_ID_UAT' : 'FIREBASE_APP_ID_PROD';
const appId = process.env[appIdEnvVar];
if (!appId) {
  console.error(
    `Missing ${appIdEnvVar} — set it to this flavor's Firebase Android app id ` +
      '(Firebase console -> Project settings -> General -> Your apps). See App/deploy.md.',
  );
  process.exit(1);
}

const groups = process.env.FIREBASE_TESTER_GROUPS || 'testers';
const releaseNotes = process.env.RELEASE_NOTES || `Automated ${flavor} build`;
const artifact = apkPath(flavor, 'release');

if (!fs.existsSync(artifact)) {
  console.error(
    `Build artifact not found at ${artifact}. Run "npm run build:${flavor}:release" first ` +
      '(deploy:firebase:* scripts do this automatically).',
  );
  process.exit(1);
}

console.log(`Distributing ${artifact} to Firebase App Distribution (${flavor}, groups: ${groups})...`);
const result = spawnSync(
  'npx',
  [
    'firebase-tools',
    'appdistribution:distribute',
    artifact,
    '--app',
    appId,
    '--groups',
    groups,
    '--release-notes',
    releaseNotes,
  ],
  { stdio: 'inherit', shell: true },
);

process.exit(result.status ?? 1);
