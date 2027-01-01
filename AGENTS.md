# Better Anonymity Desktop — Agent Guide

- **Canonical repo:** `better-wealth/better-anonymity-desktop` (Electron + React + TypeScript macOS desktop control plane for `better-wealth/better-anonymity`).
- **Verification commands:**
  - Typecheck: `npm run typecheck`
  - Unit tests: `npm test` (Vitest)
- **Security invariants:**
  - `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, deny-all `setPermissionRequestHandler`, `setWindowOpenHandler(() => ({ action: 'deny' }))`, and `<meta http-equiv="Content-Security-Policy">` must stay active in production builds.
  - Never pass renderer-supplied values into `/bin/bash -lc` or unvalidated `path.join` (`resolveInsideDirectory` required for all user paths; regex allowlist for PF anchor names; integer bounds `1..65535` for ports).
  - Never bundle `**/__pycache__/**` or `*.pyc` in `extraResources`.
