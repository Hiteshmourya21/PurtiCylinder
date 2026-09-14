#!/usr/bin/env node
'use strict';

// package.json is the single source of truth for the app's version —
// android/app/build.gradle reads "version" (-> versionName) and
// "androidVersionCode" (-> versionCode) straight from it at build time.
// This is the ONLY place that should ever change either value; don't hand-
// edit build.gradle or package.json's version fields directly.
//
// Every bump — patch, minor, or major — also increments androidVersionCode
// by 1. Play Store only requires that integer strictly increase between
// uploads; it doesn't care how big the jump is, so tying it 1:1 to "a
// version bump happened" is the simplest correct rule.
//
// Usage: node scripts/version-bump.js <major|minor|patch>

const fs = require('fs');
const path = require('path');

const packageJsonPath = path.join(__dirname, '..', 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

const bumpType = (process.argv[2] || '').toLowerCase();
const validTypes = ['major', 'minor', 'patch'];

if (!validTypes.includes(bumpType)) {
  console.error('Usage: node scripts/version-bump.js <major|minor|patch>');
  process.exit(1);
}

const parts = packageJson.version.split('.').map(Number);
if (parts.length !== 3 || parts.some(Number.isNaN)) {
  console.error(`package.json "version" ("${packageJson.version}") isn't a plain major.minor.patch semver.`);
  process.exit(1);
}
const [major, minor, patch] = parts;

let nextVersion;
if (bumpType === 'major') nextVersion = `${major + 1}.0.0`;
else if (bumpType === 'minor') nextVersion = `${major}.${minor + 1}.0`;
else nextVersion = `${major}.${minor}.${patch + 1}`;

const previousVersion = packageJson.version;
const previousVersionCode = packageJson.androidVersionCode || 0;
const nextVersionCode = previousVersionCode + 1;

packageJson.version = nextVersion;
packageJson.androidVersionCode = nextVersionCode;

fs.writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);

console.log(`version: ${previousVersion} -> ${nextVersion}`);
console.log(`androidVersionCode: ${previousVersionCode} -> ${nextVersionCode}`);
console.log('package.json updated. Nothing else needs editing — build.gradle reads both values from it.');
