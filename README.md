# macOS Privacy Suite — merged skeleton

This starter repo is the first concrete merge pass for combining the three uploaded repos into one macOS desktop application.

## What this pass includes

- One shared Electron shell
- One namespaced IPC contract for both Anonsurf and Multi-Tor
- One unified preload bridge exposed as `window.privacySuite`
- One top-level React app shell with Overview / Anonsurf / Multi-Tor / Diagnostics / Setup
- One backend adapter per tool
- Legacy path fallbacks so the skeleton can point at the existing repo layouts during migration

## Merge rules baked into this starter

- `anonsurf` remains a Python-first backend domain
- `multitor` remains Python-first with Bash fallback support
- renderer code never shells out directly
- privileged actions go through Electron main
- stream events are normalized into one event shape

## Primary directories

```text
macos-privacy-suite/
  electron/
    main.ts
    preload.ts
    backend/
      core/
        ipc-contract.ts
        utils.ts
      anonsurf/
        service.ts
      multitor/
        service.ts
  src/
    App.tsx
    main.tsx
    global.d.ts
    index.css
  backends/
    anonsurf/
      anonsurf.py
    multitor/
      multitor_macos.py
      multitor-macos.sh
```

## Current integration status

Completed in this pass:

1. `src/App.tsx` now mounts the real `AnonsurfFeature` and `MultitorFeature` screens instead of placeholder quick-action panels.
2. The Multi-Tor workspace, baseline, comparison drawer, and configurator modules are now the active UI path.
3. Renderer command execution now goes through the shared `window.privacySuite.runCommand(...)` transport, so the feature modules no longer depend on namespaced helper execution.

Completed in the stream-manager pass:

4. Polling-only stream sessions have been replaced with per-tool stream managers in `electron/backend/core/stream-manager.ts`, and the renderer features now consume them through `src/features/shared/useToolStream.ts`.

The current event model is still command-backed, but stream lifecycle, adaptive backoff, duplicate suppression for status snapshots, and restart-safe session handling are now centralized instead of being hand-managed in each feature module.

The manifest migration layer continues to support these integrations by keeping the Multi-Tor configurator import/export path versioned and centralized.

## Bundle manifest + migration hooks

Multi-Tor configurator exports include `multitor.bundle.manifest.json`. Imports validate the bundle kind, schema version, declared file roles, and required files before rehydrating the configurator. Legacy bundles without a manifest still import with warnings.

The importer now has manifest-based migration hooks. A bundle with a supported future schema can be accepted, migrated into the current configurator state model, and surfaced back to the renderer with a combined manifest + migration report. The first concrete hook in this repo targets a hypothetical `multitor-configurator-state@2` bundle shape so the migration path is real code instead of a placeholder.

The latest hardening pass also adds per-file checksum metadata, declared byte counts, total bundle size limits, symlink rejection on import, and atomic writes for save/export flows so bundle handling is easier to debug and less fragile.


## Bundled backend executables

The merged repo now carries the real backend entrypoints in:

- `backends/anonsurf/anonsurf.py`
- `backends/multitor/multitor_macos.py`
- `backends/multitor/multitor-macos.sh`

The app scans these merged paths first, then falls back to the legacy source-repo layout when present.

## Panel catalog added in the merged shell

### Anonsurf sub-panels
- Status
  - Runtime controls
  - Security checklist
  - Current state
  - Settings snapshot
  - Status story
  - Activity stream
  - Verify summary
  - Live backend logs
- Guide
  - Tor installation guide
  - Dependency / install status
  - App metadata + setup guidance
- Advanced
  - Editable config.ini
  - Config validation
  - Profile + startup options
  - Bridge import + active profile
  - Policy preview
  - PF verification
  - Network services snapshot
  - Generated files
- About
  - About macOS Anonsurf
  - Failure help
  - Build metadata

### Multi-Tor sub-panels
- Dashboard
  - Tor control
  - Proxy endpoints
  - Network interface selection
  - Cluster summary
  - Verify results
- Config editor
  - Torrc editor
  - Common directives
- HAProxy stats
  - HAProxy backend status
  - Global stats
  - HAProxy preview
- Bridge config
  - Bridge configuration
  - Saved bridges
- Network & PF
  - Network interfaces
  - PF firewall rules
- Log viewer
  - Tor log viewer
  - Latest log output / session tools
- Connection test
  - Connection test action
  - Manual test commands
- Install guide
  - Installation check
  - Step-by-step installation
  - Backend install metadata
- Configurator
  - Runtime tuning
  - Bridge tuning
  - Proxy / HAProxy / upstream proxy
  - Generated artifacts
  - Validation + backend examples
- Workspaces
  - Workspace library
  - Workspace JSON preview
  - Per-instance baseline drawers


## Development and release workflow

### Node version

This repo is pinned to Node 22 LTS.

- `.nvmrc` pins the local shell version.
- `package.json` `engines` pins the supported runtime range for CI and local installs.

### Common commands

- `npm run clean` — remove build, release, and coverage outputs
- `npm run dev` — start Vite, Electron TS watch, and the Electron app with readiness/restart handling
- `npm run typecheck` — run renderer and Electron TypeScript checks
- `npm test` — run the Vitest suite
- `npm run build` — build the renderer and Electron main/preload outputs
- `npm run package:mac` — create an unpacked macOS app for smoke packaging
- `npm run validate:release:mac` — verify macOS release signing/notarization prerequisites
- `npm run dist:mac` — run release-env validation, then create distributable macOS artifacts using `electron-builder`

### Packaging and notarization

Packaging configuration now lives in `electron-builder.yml` instead of the inline `package.json` build block.

The first release-hardening pass includes:

- `electron-builder.yml` for macOS packaging output
- `build/entitlements.mac.plist` and `build/entitlements.mac.inherit.plist`
- `scripts/notarize.mjs` as the `afterSign` hook
- `.github/workflows/ci.yml` with a macOS smoke packaging job

#### Local unsigned smoke package

For a quick packaging sanity check without code signing:

```bash
npm ci
CSC_IDENTITY_AUTO_DISCOVERY=false npm run package:mac
```

That produces an unpacked `.app` bundle under `release/` on macOS.

#### Local signed / notarized distribution build

Provide one of the supported Apple credential strategies and run:

```bash
npm ci
npm run dist:mac
```

`scripts/notarize.mjs` will skip notarization automatically when:

- the platform is not macOS
- `CSC_IDENTITY_AUTO_DISCOVERY=false`
- no Apple notarization credentials are present

A step-by-step release checklist now lives in `docs/release-macos.md`.

Supported environment variables:

**Apple ID + app-specific password**

- `APPLE_ID`
- `APPLE_APP_SPECIFIC_PASSWORD`
- `APPLE_TEAM_ID`

**App Store Connect API key**

- `APPLE_API_KEY`
- `APPLE_API_KEY_ID`
- `APPLE_API_ISSUER` (omit for individual keys)

**Keychain profile**

- `APPLE_KEYCHAIN_PROFILE`

### CI

The GitHub Actions workflow now does two things:

1. Ubuntu validation for install, typecheck, test, and build.
2. macOS smoke packaging with signing auto-discovery disabled so packaging regressions are caught without requiring release credentials.
