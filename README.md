# Better Anonymity Desktop

Hardened macOS Electron + React desktop control plane for **[Better Anonymity](https://github.com/better-wealth/better-anonymity)** — unifying whole-machine **System Routing** and unprivileged **Tor Pools & PAC** over the single canonical `better-anonymity` CLI engine.

## Architecture & Security Model

- **Unified Electron Shell & Preload Bridge:** Renderer code (`src/`) never spawns processes or reads the filesystem directly; all actions cross a typed preload bridge (`window.privacySuite`).
- **Single Canonical Engine (`better-anonymity` CLI):** Electron resolves `better-anonymity` (`BETTER_ANONYMITY_BIN`, `/opt/homebrew/bin/better-anonymity`, `/usr/local/bin/better-anonymity`, or sibling dev checkout) and delegates to `better-anonymity routing` and `better-anonymity multitor` — zero duplicated Python backends.
- **Strict Privilege Separation:**
  - **System Routing (`routing`):** Only explicitly allowlisted system actions (`config-init`, `config-save`, `import-bridges`, `init`, `start`, `stop`, `newnym`, `pfcheck`, `pf-apply`) may request elevation via `electron/backend/core/privileged-allowlist.ts`.
  - **Tor Pools (`multitor`):** **100% unprivileged** (`PRIVILEGED_ACTIONS.multitor` is empty) — Tor instances, state files (`0o600`), and `launchd` user agents run strictly as the signed-in user.
- **Centralized Stream Manager:** `electron/backend/core/stream-manager.ts` + `src/features/shared/useToolStream.ts` manage adaptive polling, duplicate suppression, and clean teardown on window close.
- **Hardened Config Bundles:** Multi-Tor configurator exports include `multitor.bundle.manifest.json` with schema validation, per-file FNV-1a checksums, byte-length limits, symlink rejection on import, and atomic writes.

## Repository Layout

```text
better-anonymity-desktop/
  electron/
    main.ts
    preload.cts
    app/security.ts               # CSP, navigation & permission guards
    backend/
      core/                       # IPC contract, CLI resolver, allowlist, validation, stream manager
      anonsurf/service.ts         # System Routing adapter -> better-anonymity routing
      multitor/service.ts         # Tor Pools adapter -> better-anonymity multitor
  src/
    App.tsx
    features/anonsurf/            # System Routing panels
    features/multitor/            # Tor Pools & PAC panels
    features/shared/              # Shared stream hooks & result views
```

## Development & Verification

- **Node version:** Node 22 LTS (`.nvmrc` and `package.json` `engines`).

```bash
npm ci
npm run dev          # Vite + Electron TS watch + Electron app
npm run typecheck    # Renderer + Electron TypeScript checks
npm test             # Vitest suite (24 files / 81 tests)
npm run build        # Production renderer + Electron main/preload build
npm run ci           # typecheck + test + build
python3 -m unittest discover -s backends/tests -v
```

## Packaging & macOS Notarization

Packaging is configured in `electron-builder.yml` with `build/entitlements.mac.plist`, `build/entitlements.mac.inherit.plist`, and `scripts/notarize.mjs` (`afterSign`). See [docs/release-macos.md](docs/release-macos.md) for the full release checklist.

```bash
# Local unsigned smoke package (outputs unpacked .app under release/)
CSC_IDENTITY_AUTO_DISCOVERY=false npm run package:mac

# Signed & notarized distribution build (requires Apple credentials)
npm run validate:release:mac
npm run dist:mac
```

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on `macos-latest`:
- `npm ci` + `npm run ci` (TypeScript typecheck, Vitest unit suite, Vite + Electron build)
