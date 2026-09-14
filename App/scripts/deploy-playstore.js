#!/usr/bin/env node
'use strict';

// Uploads the already-built prod release AAB to the Play Console via the
// Android Publisher API (no Fastlane/Ruby dependency — stays in the same
// Node toolchain as the rest of this project). Run via `npm run
// deploy:playstore` — that builds the bundle first.
//
// Requires a Google Cloud service account linked to the Play Console with
// "Release manager" access (or broader), and PLAY_STORE_SERVICE_ACCOUNT_JSON
// pointing at its downloaded key file. See App/deploy.md "One-time setup:
// Play Store" — the very first release to a given track MUST be uploaded
// once by hand through the Play Console UI; the API can't create an app's
// first release.
//
// Usage: node scripts/deploy-playstore.js [track]
//   track defaults to PLAY_STORE_TRACK, then "internal".

const fs = require('fs');
const { google } = require('googleapis');
const { aabPath } = require('./artifactPaths');

const PACKAGE_NAME = 'com.cylinderkhata.app';
const track = process.argv[2] || process.env.PLAY_STORE_TRACK || 'internal';
const keyFile = process.env.PLAY_STORE_SERVICE_ACCOUNT_JSON;

async function main() {
  if (!keyFile) {
    console.error(
      'Missing PLAY_STORE_SERVICE_ACCOUNT_JSON — set it to the path of your Play Console ' +
        'service-account key file. See App/deploy.md.',
    );
    process.exit(1);
  }
  if (!fs.existsSync(keyFile)) {
    console.error(`PLAY_STORE_SERVICE_ACCOUNT_JSON points at a file that doesn't exist: ${keyFile}`);
    process.exit(1);
  }

  const artifact = aabPath('prod', 'release');
  if (!fs.existsSync(artifact)) {
    console.error(
      `Build artifact not found at ${artifact}. Run "npm run build:prod:bundle" first ` +
        '("npm run deploy:playstore" does this automatically).',
    );
    process.exit(1);
  }

  const auth = new google.auth.GoogleAuth({
    keyFile,
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });
  const androidpublisher = google.androidpublisher({ version: 'v3', auth });

  console.log(`Creating an edit for ${PACKAGE_NAME}...`);
  const edit = await androidpublisher.edits.insert({ packageName: PACKAGE_NAME });
  const editId = edit.data.id;

  console.log(`Uploading ${artifact}...`);
  const upload = await androidpublisher.edits.bundles.upload({
    packageName: PACKAGE_NAME,
    editId,
    media: {
      mimeType: 'application/octet-stream',
      body: fs.createReadStream(artifact),
    },
  });
  const versionCode = upload.data.versionCode;

  console.log(`Assigning version code ${versionCode} to the "${track}" track...`);
  await androidpublisher.edits.tracks.update({
    packageName: PACKAGE_NAME,
    editId,
    track,
    requestBody: {
      track,
      releases: [{ versionCodes: [String(versionCode)], status: 'completed' }],
    },
  });

  console.log('Committing edit...');
  await androidpublisher.edits.commit({ packageName: PACKAGE_NAME, editId });

  console.log(`Done — version code ${versionCode} is live on the "${track}" track.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
