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
const path = require('path');
const { apkPath } = require('./artifactPaths');

const flavor = (process.argv[2] || '').toLowerCase();
if (!['uat', 'prod'].includes(flavor)) {
  console.error('Usage: node scripts/deploy-firebase.js <uat|prod>');
  process.exit(1);
}

const appIdEnvVar = flavor === 'uat' ? 'FIREBASE_APP_ID_UAT' : 'FIREBASE_APP_ID_PROD';
const appId = process.env[appIdEnvVar];
console.log(`Deploying ${flavor} build to Firebase App Distribution (app id: ${appId})...`);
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
const firebaseCli = require.resolve('firebase-tools/lib/bin/firebase.js');

if (!fs.existsSync(firebaseCli)) {
  console.error(
    'Firebase CLI not found. Install it with: npm install --save-dev firebase-tools',
  );
  process.exit(1);
}

console.log(`Using Firebase CLI: ${firebaseCli}`);
const result = spawnSync(
  process.execPath,
  [
    firebaseCli,
    'appdistribution:distribute',
    artifact,
    '--app',
    appId,
    '--groups',
    groups,
    '--release-notes',
    releaseNotes,
  ],
  {
    stdio: 'inherit',
  },
);

if (result.error) {
  console.error('Failed to execute Firebase CLI:', result.error);
  process.exit(1);
}

if (result.status !== 0) {
  console.error(`Firebase CLI exited with status ${result.status}`);
  process.exit(result.status ?? 1);
}

console.log('Firebase App Distribution upload completed successfully.');