# BACKLOG

This backlog tracks the stabilization and hardening roadmap for the merged macOS Privacy Suite repo.

## Milestones

- [x] **Sprint A — consistency, safety, and type confidence**
  - [x] P0 — Standardize stream/session error events
  - [x] P1 — Tighten IPC typing by tool/action
  - [x] P2 — Harden command execution inputs
- [ ] **Sprint B — refactorability and developer ergonomics**
  - [ ] P3 — Break up large feature/domain files
  - [x] P4 — Fix the Electron dev loop readiness/restart behavior
  - [x] P5 — Add tests for risky logic paths
- [ ] **Sprint C — release hardening and maintainability**
  - [x] P6 — Add packaging/build infrastructure
  - [x] P7 — Harden the bundle/file layer
  - [x] P8 — Move feature state into reducers/stores
- [ ] **Nice-to-have follow-ups**
  - [x] N1 — Backend-native event streams
  - [ ] N2 — API surface cleanup
  - [ ] N3 — Shared components cleanup

---

## Sprint A — consistency, safety, and type confidence

### P0 — Standardize stream/session error events
**Status:** Done
**Goal:** stream failures should use the same structured error model as command/helper failures.

**Files**
- [ ] `electron/backend/core/ipc-contract.ts`
- [ ] `electron/backend/core/error-normalization.ts`
- [ ] `electron/backend/core/stream-manager.ts`
- [x] `src/features/shared/useToolStream.ts`
- [ ] `src/features/shared/backend-issues.ts`
- [ ] `src/features/shared/ui.tsx`
- [ ] `src/features/anonsurf/AnonsurfFeature.tsx`
- [x] `src/features/multitor/MultitorFeature.tsx`

**Tasks**
- [ ] Change stream events from plain `event.error: string` to structured fields.
- [ ] Normalize stream startup/retry/terminal failures through the shared backend error classifier.
- [ ] Update `useToolStream(...)` to expose a structured `backendIssue`.
- [ ] Render `BackendErrorCallout` for stream failures in the same way as command/helper failures.

**Definition of done**
- [ ] No interactive panel renders raw stream error strings.
- [ ] Stream failures carry `errorCode`, `errorTitle`, `remediation`, and optional `details`.

### P1 — Tighten IPC typing by tool/action
**Status:** Done
**Goal:** invalid tool/action combinations should be impossible at compile time.

**Files**
- [ ] `electron/backend/core/ipc-contract.ts`
- [ ] `electron/preload.cts`
- [ ] `electron/main.ts`
- [ ] `src/global.d.ts`
- [ ] `src/features/anonsurf/AnonsurfFeature.tsx`
- [x] `src/features/multitor/MultitorFeature.tsx`
- [ ] `src/features/multitor/configurator.ts`
- [ ] `electron/backend/core/command-types.ts` *(new)*

**Tasks**
- [ ] Make `CommandRequest` a discriminated union by `tool`.
- [ ] Make `StreamRequest` a discriminated union by `tool`.
- [ ] Update preload/global typings to preserve tool-specific action autocomplete.
- [ ] Replace generic namespaced helper signatures with tool-specific ones.

**Definition of done**
- [ ] TypeScript rejects invalid requests like `{ tool: 'anonsurf', action: 'config-example' }`.
- [ ] `runCommand(...)` and `startStream(...)` autocomplete only valid actions for the selected tool.

### P2 — Harden command execution inputs
**Status:** Done for the highest-risk action flows (Anonsurf start/init/pf-apply/import-bridges/config-save and Multi-Tor init/validate/install-launchd/uninstall-launchd/policy-resolve).
**Goal:** stop passing loosely validated CLI-style flags from the renderer into privileged backend flows.

**Files**
- [ ] `electron/backend/core/ipc-contract.ts`
- [ ] `electron/backend/core/command-validation.ts` *(new)*
- [ ] `electron/backend/core/privileged-allowlist.ts` *(new)*
- [ ] `electron/main.ts`
- [ ] `electron/backend/anonsurf/service.ts`
- [ ] `electron/backend/multitor/service.ts`
- [ ] `src/features/anonsurf/AnonsurfFeature.tsx`
- [x] `src/features/multitor/MultitorFeature.tsx`

**Tasks**
- [ ] Validate tool/action combinations at runtime before dispatch.
- [ ] Add a privileged action allowlist.
- [ ] Reject malformed args, unsupported engines, and invalid stream kinds.
- [ ] Begin replacing raw `args?: string[]` with action-specific payloads for high-risk workflows.

**Definition of done**
- [ ] Invalid command/stream requests are rejected in `main.ts` before backend execution.
- [ ] Privileged execution only happens for allowlisted actions.

---

## Sprint B — refactorability and developer ergonomics

### P3 — Break up large feature/domain files
**Status:** Started — initial extraction added `src/features/multitor/commands.ts`, `src/features/multitor/hooks/useMultitorCommandRunner.ts`, and `src/features/multitor/configuration-api.ts`.
**Goal:** reduce file size and isolate responsibilities.

#### P3A — Split Multi-Tor configurator
**Files**
- [ ] `src/features/multitor/configurator.ts`
- [ ] `src/features/multitor/import-export/manifest.ts` *(new)*
- [ ] `src/features/multitor/import-export/import.ts` *(new)*
- [ ] `src/features/multitor/import-export/export.ts` *(new)*
- [ ] `src/features/multitor/import-export/migrate.ts` *(new)*
- [ ] `src/features/multitor/config/generate.ts` *(new)*
- [ ] `src/features/multitor/config/validate.ts` *(new)*
- [ ] `src/features/multitor/config/bridges.ts` *(new)*
- [ ] `src/features/multitor/config/state.ts` *(new)*

**Tasks**
- [ ] Move manifest read/write logic out.
- [ ] Move migration logic out.
- [ ] Move artifact generation out.
- [ ] Move bridge normalization/validation out.

#### P3B — Split Multi-Tor feature orchestration
**Files**
- [x] `src/features/multitor/MultitorFeature.tsx`
- [ ] `src/features/multitor/hooks/useMultitorDashboard.ts` *(new)*
- [ ] `src/features/multitor/hooks/useMultitorConfigurator.ts` *(new)*
- [ ] `src/features/multitor/hooks/useMultitorWorkspaces.ts` *(new)*
- [ ] `src/features/multitor/hooks/useMultitorInstall.ts` *(new)*

#### P3C — Split Multi-Tor panels
**Status:** In progress — `panels.tsx` is now a barrel and `MultitorTabContent.tsx` has been split into `tabs/*` render modules.
**Files**
- [ ] `src/features/multitor/panels.tsx`
- [ ] `src/features/multitor/panels/dashboard.tsx` *(new)*
- [ ] `src/features/multitor/panels/configurator.tsx` *(new)*
- [ ] `src/features/multitor/panels/bridge-config.tsx` *(new)*
- [ ] `src/features/multitor/panels/network-pf.tsx` *(new)*
- [ ] `src/features/multitor/panels/install-guide.tsx` *(new)*
- [ ] `src/features/multitor/panels/log-viewer.tsx` *(new)*
- [ ] `src/features/multitor/panels/haproxy-stats.tsx` *(new)*

#### P3D — Split Anonsurf feature/panels
**Status:** In progress — `AnonsurfFeature.tsx` is a thin shell, `panels.tsx` has been split into `panels/*`, and controller state is now broken into `useAnonsurfStatus.ts`, `useAnonsurfConfig.ts`, and `useAnonsurfInstall.ts`.
**Files**
- [ ] `src/features/anonsurf/AnonsurfFeature.tsx`
- [ ] `src/features/anonsurf/panels.tsx`
- [ ] `src/features/anonsurf/hooks/useAnonsurfStatus.ts` *(new)*
- [ ] `src/features/anonsurf/hooks/useAnonsurfConfig.ts` *(new)*
- [ ] `src/features/anonsurf/hooks/useAnonsurfInstall.ts` *(new)*
- [ ] `src/features/anonsurf/panels/status.tsx` *(new)*
- [ ] `src/features/anonsurf/panels/guide.tsx` *(new)*
- [ ] `src/features/anonsurf/panels/advanced.tsx` *(new)*
- [ ] `src/features/anonsurf/panels/about.tsx` *(new)*

#### P3E — Split Electron main/stream layer
**Status:** Done — `electron/main.ts` is now lifecycle/composition glue; IPC registration lives in `electron/ipc/{commands,helpers,files,network}.ts`; stream implementations live in `electron/backend/core/streams/{base,anonsurf,multitor}.ts`; CSP and window creation moved into `electron/app/{security,window}.ts`; focused Vitest coverage now protects IPC command routing and stream-registry behavior.
**Files**
- [ ] `electron/main.ts`
- [ ] `electron/backend/core/stream-manager.ts`
- [ ] `electron/ipc/commands.ts` *(new)*
- [ ] `electron/ipc/helpers.ts` *(new)*
- [ ] `electron/ipc/files.ts` *(new)*
- [ ] `electron/ipc/network.ts` *(new)*
- [ ] `electron/backend/core/streams/base.ts` *(new)*
- [ ] `electron/backend/core/streams/anonsurf.ts` *(new)*
- [ ] `electron/backend/core/streams/multitor.ts` *(new)*

**Definition of done**
- [ ] The largest files are mostly below ~400 lines.
- [ ] Rendering, parsing, validation, storage, and IPC responsibilities are separated.

### P4 — Fix the Electron dev loop readiness/restart behavior
**Status:** Done — `tools/dev-electron.mjs` now waits for the Vite dev server and fresh Electron build artifacts before launching, restarts Electron when `dist-electron/{main,preload}` outputs change, and invokes local Vite/TypeScript entrypoints directly instead of fragile package/bin shims.
**Goal:** remove fragile sleep-based startup.

**Files**
- [ ] `tools/dev-electron.mjs`
- [x] `package.json`

**Tasks**
- [x] Wait until Vite responds on `127.0.0.1:3000`.
- [x] Wait until `dist-electron/main.js` exists after the first TS emit.
- [x] Launch Electron only after both conditions pass.
- [x] Restart Electron when the main/preload build changes.

**Definition of done**
- [x] `npm run dev` starts reliably without fixed delays.

### P5 — Add tests for risky logic paths
**Status:** Done — Vitest coverage now includes Anonsurf hook/tab seams, Multi-Tor manifest/migration/generation helpers, Electron command routing, stream manager behavior, backend error normalization, and an App shell smoke test.
**Goal:** protect the repo before the next feature wave.

**Files**
- [x] `package.json`
- [x] `vitest.config.ts` *(new)*
- [x] `src/features/multitor/__tests__/manifest.test.ts` *(new)*
- [x] `src/features/multitor/__tests__/migration.test.ts` *(new)*
- [x] `src/features/multitor/__tests__/generate.test.ts` *(new)*
- [x] `electron/backend/core/__tests__/error-normalization.test.ts` *(new)*
- [x] `electron/backend/core/__tests__/stream-manager.test.ts` *(new)*
- [x] `electron/__tests__/command-routing.test.ts` *(new)*
- [x] `src/__tests__/App.smoke.test.tsx` *(new)*

**Definition of done**
- [x] Manifest/migration/file/stream logic has automated coverage.

---

## Sprint C — release hardening and maintainability

### P6 — Add packaging/build infrastructure
**Status:** Done — Node pinning, packaging scripts, electron-builder config, CI, notarization scaffolding, release-env validation, and a macOS dist checklist are now in place.
**Goal:** make local setup and releases predictable.

**Files**
- [x] `package.json`
- [x] `.nvmrc` *(new)*
- [x] `.github/workflows/ci.yml` *(new)*
- [x] `README.md`
- [x] `electron-builder.yml` *(new, or equivalent config extraction)*
- [x] `scripts/notarize.mjs`
- [x] `scripts/validate-macos-release-env.mjs` *(new)*
- [x] `docs/release-macos.md` *(new)*

**Tasks**
- [x] Pin Node to 22 LTS in `.nvmrc` and `engines`.
- [x] Add `clean`, `package:mac`, and `dist:mac` scripts.
- [x] Add CI for install, typecheck, build, and smoke package.
- [x] Document local signing/notarization flow.

### P7 — Harden the bundle/file layer
**Status:** Done — Multi-Tor bundles now carry checksum + byte metadata, import/export enforces total-size limits, symlinked imports are rejected, save/export writes are atomic with optional backups, and compatibility tests cover the manifest round-trip plus file-layer guards.
**Goal:** make import/export safer and easier to debug.

**Files**
- [x] `electron/ipc/files.ts`
- [x] `electron/ipc/file-io.ts` *(new)*
- [x] `src/features/multitor/import-export/manifest.ts`
- [x] `src/features/multitor/import-export/import.ts`
- [x] `src/features/multitor/import-export/export.ts`
- [x] `src/features/multitor/__tests__/manifest.test.ts`
- [x] `electron/ipc/__tests__/file-io.test.ts` *(new)*

**Tasks**
- [x] Add checksum/hash entries to `multitor.bundle.manifest.json`.
- [x] Add total bundle size limits.
- [x] Explicitly reject symlinks on import.
- [x] Use atomic writes for save/export flows.
- [x] Optionally support backup-on-overwrite.
- [x] Add manifest writer/reader compatibility tests.

### P8 — Move feature state into reducers/stores
**Status:** Done — Multi-Tor feature-shell, workspace, dashboard, and configurator controller state now flow through reducer-backed state modules; Anonsurf now uses reducer-backed state for tab selection, controller shell state, and the status/config/install controller slices.
**Goal:** reduce wide `useState(...)` sprawl and improve testability.

**Files**
- [x] `src/features/multitor/MultitorFeature.tsx`
- [x] `src/features/anonsurf/AnonsurfFeature.tsx`
- [x] `src/features/multitor/state/actions.ts` *(new)*
- [x] `src/features/multitor/state/reducer.ts` *(new)*
- [x] `src/features/multitor/state/selectors.ts` *(new)*
- [x] `src/features/multitor/state/dashboard.ts` *(new)*
- [x] `src/features/multitor/state/configurator.ts` *(new)*
- [x] `src/features/anonsurf/state/controller.ts` *(new)*
- [x] `src/features/anonsurf/state/status.ts` *(new)*
- [x] `src/features/anonsurf/state/config.ts` *(new)*
- [x] `src/features/anonsurf/state/install.ts` *(new)*

**Tasks**
- [x] Move Multi-Tor dashboard/configurator/workspace state into `useReducer`.
- [x] Add selectors for derived state.
- [x] Move Anonsurf status/config/install state into a reducer.

---

## Nice-to-have after P0–P8

### N1 — Backend-native event streams
**Status:** Done — ongoing stream updates now prefer backend-native NDJSON subprocess streams, polling remains as a fallback, and the renderer consumes typed native stream payloads end-to-end instead of translating everything back into command-envelope-only data.
**Files likely**
- [x] `backends/anonsurf/anonsurf.py`
- [x] `backends/multitor/multitor_macos.py`
- [x] `electron/backend/core/streams/*`
- [x] `src/features/shared/useToolStream.ts`

**Tasks**
- [x] Move away from command-backed polling.
- [x] Prefer NDJSON/stdout or socket-based event streams.
- [x] Add richer event types instead of repeated command envelopes.

### N2 — API surface cleanup
**Status:** Done — namespaced preload helpers were removed from `electron/preload.cts`/`src/global.d.ts`, and feature modules now route through `src/features/shared/bridge.ts` instead of calling `window.privacySuite.*` directly.
**Files likely**
- [x] `electron/preload.cts`
- [x] `src/global.d.ts`
- [x] feature call sites
- [x] `src/features/shared/bridge.ts` *(new)*

**Tasks**
- [x] Deprecate namespaced preload helpers once the generic command bus is fully stable.
- [x] Remove legacy helper usage from feature modules.

### N3 — Shared components cleanup
**Status:** Done — shared UI primitives now live under `src/features/shared/components/*`, `src/features/shared/ui.tsx` is a thin barrel, and both Anonsurf and Multi-Tor panels now reuse centralized panel shells, status-pill rows, JSON/code/log surfaces, notices, and empty/error state components.
**Files likely**
- [x] `src/features/shared/ui.tsx`
- [x] `src/features/shared/components/*` *(new)*

**Tasks**
- [x] Centralize panel shells.
- [x] Centralize status pills.
- [x] Centralize JSON viewers.
- [x] Centralize code/log surfaces.
- [x] Centralize empty/error states.

---

## Recommended execution order

- [ ] 1. P0 — Standardize stream/session error events
- [ ] 2. P1 — Tighten IPC typing by tool/action
- [ ] 3. P2 — Harden command execution inputs
- [ ] 4. P3 — Break up large feature/domain files
- [x] 5. P4 — Fix `dev-electron.mjs` readiness/restart behavior
- [x] 6. P5 — Add tests for manifest/migration/file/stream logic
- [x] 7. P6 — Add Node pinning, release scripts, and CI
- [x] 8. P7 — Harden bundle/file import/export
- [x] 9. P8 — Move large feature state into reducers/stores
