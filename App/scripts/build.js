#!/usr/bin/env node
'use strict';

// Cross-platform wrapper around `gradlew` (the RN/Gradle wrapper script
// differs by OS — gradlew vs gradlew.bat — and calling it via a raw
// "cd android && ./gradlew ..." npm script breaks on Windows). Picks the
// Gradle task from <flavor>/<buildType>, e.g. "uat debug" -> assembleUatDebug.
//
// Usage: node scripts/build.js <uat|prod> <debug|release> [--bundle]

const { spawnSync } = require('child_process');
const path = require('path');
const { apkPath, aabPath } = require('./artifactPaths');

const [, , flavorArg, buildTypeArg, ...rest] = process.argv;
const bundleMode = rest.includes('--bundle');

const flavor = (flavorArg || '').toLowerCase();
const buildType = (buildTypeArg || '').toLowerCase();

if (!['uat', 'prod'].includes(flavor)) {
  console.error(`Unknown flavor "${flavorArg}" — expected "uat" or "prod".`);
  console.error('Usage: node scripts/build.js <uat|prod> <debug|release> [--bundle]');
  process.exit(1);
}
if (!['debug', 'release'].includes(buildType)) {
  console.error(`Unknown build type "${buildTypeArg}" — expected "debug" or "release".`);
  console.error('Usage: node scripts/build.js <uat|prod> <debug|release> [--bundle]');
  process.exit(1);
}

function capitalize(word) {
  return word[0].toUpperCase() + word.slice(1);
}

const taskPrefix = bundleMode ? 'bundle' : 'assemble';
const task = `${taskPrefix}${capitalize(flavor)}${capitalize(buildType)}`;

const androidDir = path.join(__dirname, '..', 'android');
const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';

console.log(`Running "${gradlew} ${task}" in ${androidDir}...`);
const result = spawnSync(gradlew, [task], {
  cwd: androidDir,
  stdio: 'inherit',
  shell: true,
});

if (result.status === 0) {
  const artifact = bundleMode ? aabPath(flavor, buildType) : apkPath(flavor, buildType);
  console.log(`Built: ${artifact}`);
}

process.exit(result.status ?? 1);
