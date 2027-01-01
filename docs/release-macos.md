# macOS release checklist

Use this checklist before running `npm run dist:mac`.

## 1. Local environment

- macOS host machine
- Node 22.x (`cat .nvmrc`)
- `npm ci` completed successfully
- `npm run typecheck`
- `npm test`
- `npm run build`

## 2. Release configuration files

Confirm these files exist and are current:

- `electron-builder.yml`
- `scripts/notarize.mjs`
- `build/entitlements.mac.plist`
- `build/entitlements.mac.inherit.plist`

## 3. Code signing

Choose one signing strategy:

- local Keychain auto-discovery
- explicit `CSC_LINK` / `CSC_NAME`
- local identity exported to the environment used by `electron-builder`

For unsigned packaging sanity checks, do **not** use `dist:mac`. Use:

```bash
CSC_IDENTITY_AUTO_DISCOVERY=false npm run package:mac
```

## 4. Notarization

Provide one notarization credential strategy:

### Apple ID

- `APPLE_ID`
- `APPLE_APP_SPECIFIC_PASSWORD`
- `APPLE_TEAM_ID`

### App Store Connect API key

- `APPLE_API_KEY`
- `APPLE_API_KEY_ID`
- `APPLE_API_ISSUER` when the key is issuer-scoped

### Keychain profile

- `APPLE_KEYCHAIN_PROFILE`

## 5. Validate the environment

```bash
npm run validate:release:mac
```

That script checks:

- Node major version
- required release config files
- macOS host platform
- whether `dist:mac` is being attempted with signing disabled
- notarization credential presence

## 6. Build distributable artifacts

```bash
npm run dist:mac
```

Expected outputs land in `release/` and typically include:

- unpacked `.app`
- `.zip`
- `.dmg`

## 7. Post-build verification

- app launches locally
- unsigned smoke package path still works when needed
- signed build identifies the expected Developer ID
- notarization submission succeeds
- stapling / Gatekeeper verification succeeds
- release notes mention the app version and date
