import path from 'node:path';
import { notarize } from '@electron/notarize';

function resolveAppPath(context) {
  const appName = context.packager.appInfo.productFilename;
  return path.join(context.appOutDir, `${appName}.app`);
}

function hasAppleIdCredentials() {
  return Boolean(process.env.APPLE_ID && process.env.APPLE_APP_SPECIFIC_PASSWORD && process.env.APPLE_TEAM_ID);
}

function hasApiKeyCredentials() {
  return Boolean(process.env.APPLE_API_KEY && process.env.APPLE_API_KEY_ID);
}

export default async function notarizeMacApp(context) {
  if (context.electronPlatformName !== 'darwin') {
    return;
  }

  if (process.env.CSC_IDENTITY_AUTO_DISCOVERY === 'false') {
    console.log('[notarize] Skipping notarization because code signing auto-discovery is disabled.');
    return;
  }

  const appPath = resolveAppPath(context);

  if (!hasAppleIdCredentials() && !hasApiKeyCredentials() && !process.env.APPLE_KEYCHAIN_PROFILE) {
    console.log('[notarize] Skipping notarization because no Apple notarization credentials were provided.');
    return;
  }

  const args = { appPath };

  if (process.env.APPLE_KEYCHAIN_PROFILE) {
    args.keychainProfile = process.env.APPLE_KEYCHAIN_PROFILE;
  } else if (hasApiKeyCredentials()) {
    args.appleApiKey = process.env.APPLE_API_KEY;
    args.appleApiKeyId = process.env.APPLE_API_KEY_ID;
    if (process.env.APPLE_API_ISSUER) {
      args.appleApiIssuer = process.env.APPLE_API_ISSUER;
    }
  } else {
    args.appleId = process.env.APPLE_ID;
    args.appleIdPassword = process.env.APPLE_APP_SPECIFIC_PASSWORD;
    args.teamId = process.env.APPLE_TEAM_ID;
  }

  console.log(`[notarize] Submitting ${appPath} for notarization.`);
  await notarize(args);
  console.log('[notarize] Notarization complete.');
}
