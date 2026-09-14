'use strict';

// Where Gradle actually writes build output for a given flavor/buildType —
// shared by build.js (to print it) and the deploy-*.js scripts (to find the
// file to upload), so the naming convention only lives in one place.

const path = require('path');

const APP_ROOT = path.join(__dirname, '..');

function capitalize(word) {
  return word[0].toUpperCase() + word.slice(1);
}

function apkPath(flavor, buildType) {
  return path.join(
    APP_ROOT,
    'android',
    'app',
    'build',
    'outputs',
    'apk',
    flavor,
    buildType,
    `app-${flavor}-${buildType}.apk`,
  );
}

function aabPath(flavor, buildType) {
  const variant = `${flavor}${capitalize(buildType)}`;
  return path.join(
    APP_ROOT,
    'android',
    'app',
    'build',
    'outputs',
    'bundle',
    variant,
    `app-${flavor}-${buildType}.aab`,
  );
}

module.exports = { apkPath, aabPath };
