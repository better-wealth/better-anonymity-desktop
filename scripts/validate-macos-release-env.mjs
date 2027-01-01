import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const errors = [];
const warnings = [];
const checks = [];

function exists(relativePath) {
  return fs.existsSync(path.join(repoRoot, relativePath));
}

function hasAppleIdCredentials() {
  return Boolean(env.APPLE_ID && env.APPLE_APP_SPECIFIC_PASSWORD && env.APPLE_TEAM_ID);
}

function hasApiKeyCredentials() {
  return Boolean(env.APPLE_API_KEY && env.APPLE_API_KEY_ID);
}

function hasKeychainProfile() {
  return Boolean(env.APPLE_KEYCHAIN_PROFILE);
}

function hasNotarizationCredentials() {
  return hasAppleIdCredentials() || hasApiKeyCredentials() || hasKeychainProfile();
}

function hasExplicitSigningHints() {
  return Boolean(env.CSC_LINK || env.CSC_NAME || env.MAC_CODESIGN_IDENTITY || env.APPLE_KEYCHAIN_PROFILE);
}

const majorNode = Number.parseInt(process.versions.node.split('.')[0] ?? '0', 10);
if (majorNode !== 22) {
  errors.push(`Node 22 is required for release builds; found ${process.versions.node}.`);
} else {
  checks.push(`Node ${process.versions.node} matches the pinned major version.`);
}

for (const requiredPath of [
  'electron-builder.yml',
  'scripts/notarize.mjs',
  'build/entitlements.mac.plist',
  'build/entitlements.mac.inherit.plist',
]) {
  if (!exists(requiredPath)) {
    errors.push(`Missing required release file: ${requiredPath}`);
  } else {
    checks.push(`Found ${requiredPath}.`);
  }
}

if (process.platform !== 'darwin') {
  errors.push('macOS release builds should be run on darwin because code signing and notarization require macOS tooling.');
} else {
  checks.push('Running on macOS.');
}

if (env.CSC_IDENTITY_AUTO_DISCOVERY === 'false') {
  errors.push('CSC_IDENTITY_AUTO_DISCOVERY=false disables signing discovery. Use npm run package:mac for unsigned smoke packaging instead of dist:mac.');
} else if (hasExplicitSigningHints()) {
  checks.push('Found explicit code-signing configuration via environment variables.');
} else {
  warnings.push('No explicit code-signing environment variables were found. dist:mac will rely on local Keychain identity auto-discovery.');
}

if (hasAppleIdCredentials()) {
  checks.push('Apple ID notarization credentials detected.');
} else if (hasApiKeyCredentials()) {
  checks.push('App Store Connect API key notarization credentials detected.');
  if (!env.APPLE_API_ISSUER) {
    warnings.push('APPLE_API_ISSUER is unset. That is valid for individual API keys but not for team keys.');
  }
} else if (hasKeychainProfile()) {
  checks.push('Keychain profile notarization credentials detected.');
} else {
  errors.push('No notarization credential strategy is configured. Set APPLE_KEYCHAIN_PROFILE, APPLE_ID + APPLE_APP_SPECIFIC_PASSWORD + APPLE_TEAM_ID, or APPLE_API_KEY + APPLE_API_KEY_ID (+ APPLE_API_ISSUER when required).');
}

console.log('macOS release environment validation');
console.log('================================');
for (const entry of checks) {
  console.log(`✓ ${entry}`);
}
for (const entry of warnings) {
  console.warn(`! ${entry}`);
}
for (const entry of errors) {
  console.error(`✗ ${entry}`);
}

if (errors.length > 0) {
  console.error('\nRelease env validation failed. See docs/release-macos.md for the dist:mac checklist.');
  process.exit(1);
}

console.log('\nRelease env validation passed. You can run npm run dist:mac.');
