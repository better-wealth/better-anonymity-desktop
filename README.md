# Better Anonymity Desktop

Hardened macOS Electron + React desktop control plane for **Anonsurf** and **Multi-Tor**, backed by isolated Python engines and a strict IPC allowlist.

## Architecture & Security Model

- **Unified Electron Shell & Preload Bridge:** Renderer code (`src/`) never spawns processes or reads the filesystem directly; all actions cross a typed preload bridge (`window.privacySuite`).
- **Strict Privilege Separation:**
  - `anonsurf`: Only explicitly allowlisted system actions (`config-init`, `config-save`, `import-bridges`, `init`, `start`, `stop`, `newnym`, `pfcheck`, `pf-apply`) may request elevation via `electron/backend/core/privileged-allowlist.ts`.
  - `multitor`: **100% unprivileged** (`PRIVILEGED_ACTIONS.multitor` is empty) — Tor instances, state files (`0o600`), and `launchd` user agents run strictly as the signed-in user.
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
      core/                       # IPC contract, allowlist, validation, stream manager
      anonsurf/service.ts         # Anonsurf backend adapter
      multitor/service.ts         # Multi-Tor backend adapter
  src/
    App.tsx
    features/anonsurf/            # Status, Guide, Advanced, About panels
    features/multitor/            # Dashboard, Config, HAProxy, Bridges, PF, Logs, Workspaces
    features/shared/              # Shared stream hooks & result views
  backends/
    anonsurf/anonsurf.py          # Python Anonsurf engine
    multitor/multitor_macos.py    # Python Multi-Tor engine
    tests/test_backends.py        # Python stdlib unit tests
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
1. `npm ci` + `npm run ci` (TypeScript typecheck, Vitest unit suite, Vite + Electron build)
2. `python3 -m py_compile` on both Python backends
3. `python3 -m unittest discover -s backends/tests`
