import { spawn } from 'node:child_process';
import { access, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const devServerUrl = 'http://127.0.0.1:3000';
const electronEntry = path.join(repoRoot, 'dist-electron', 'main.js');
const electronPreload = path.join(repoRoot, 'dist-electron', 'preload.cjs');
const requiredBuildArtifacts = [electronEntry, electronPreload];
const pollIntervalMs = 250;
const restartDebounceMs = 300;
const readinessTimeoutMs = 120_000;

const trackedChildren = new Set();
let rendererChild = null;
let mainWatchChild = null;
let electronChild = null;
let shuttingDown = false;
let restartingElectron = false;
let buildWatcherTimer = null;
let restartTimer = null;
let pendingElectronRestart = false;
let lastBuildSignature = null;

function createLoggedChild(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: repoRoot,
    env: { ...process.env, ...(options.env ?? {}) },
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  trackedChildren.add(child);

  child.stdout?.on('data', (chunk) => {
    process.stdout.write(chunk);
  });

  child.stderr?.on('data', (chunk) => {
    process.stderr.write(chunk);
  });

  child.on('exit', () => {
    trackedChildren.delete(child);
  });

  return child;
}

function getElectronBinaryPath() {
  if (process.platform === 'win32') {
    return path.join(repoRoot, 'node_modules', 'electron', 'dist', 'electron.exe');
  }

  if (process.platform === 'darwin') {
    return path.join(
      repoRoot,
      'node_modules',
      'electron',
      'dist',
      'Electron.app',
      'Contents',
      'MacOS',
      'Electron',
    );
  }

  return path.join(repoRoot, 'node_modules', 'electron', 'dist', 'electron');
}

function launchRenderer() {
  return createLoggedChild(process.execPath, [
    path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js'),
    '--port=3000',
    '--host=127.0.0.1',
  ]);
}

function launchMainWatch() {
  return createLoggedChild(process.execPath, [
    path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
    '-p',
    'electron/tsconfig.json',
    '--watch',
    '--preserveWatchOutput',
  ]);
}

function launchElectron() {
  electronChild = createLoggedChild(getElectronBinaryPath(), [electronEntry], {
    env: {
      VITE_DEV_SERVER_URL: devServerUrl,
    },
  });

  electronChild.on('exit', (code, signal) => {
    electronChild = null;

    if (shuttingDown) {
      return;
    }

    if (restartingElectron) {
      restartingElectron = false;
      if (pendingElectronRestart) {
        pendingElectronRestart = false;
      }
      launchElectron();
      return;
    }

    const detail = signal ? `signal ${signal}` : `code ${code ?? 0}`;
    console.error(`[dev-electron] Electron exited unexpectedly (${detail}).`);
    cleanup(code ?? 1);
  });
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function serverIsReady() {
  return new Promise((resolve) => {
    const request = http.get(devServerUrl, (response) => {
      response.resume();
      resolve(true);
    });

    request.on('error', () => {
      resolve(false);
    });

    request.setTimeout(1_000, () => {
      request.destroy();
      resolve(false);
    });
  });
}

async function waitForServerReady(timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await serverIsReady()) {
      return;
    }
    await wait(pollIntervalMs);
  }

  throw new Error(`Timed out waiting for Vite on ${devServerUrl}.`);
}

async function readBuildSignature() {
  try {
    const entries = await Promise.all(
      requiredBuildArtifacts.map(async (artifactPath) => {
        await access(artifactPath);
        const info = await stat(artifactPath);
        return `${path.basename(artifactPath)}:${info.size}:${Math.floor(info.mtimeMs)}`;
      }),
    );
    return entries.join('|');
  } catch {
    return null;
  }
}

async function waitForBuildReady({ timeoutMs, initialSignature, buildStartedAt }) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const signature = await readBuildSignature();
    if (signature) {
      const stats = await Promise.all(requiredBuildArtifacts.map((artifactPath) => stat(artifactPath)));
      const artifactsAreFresh = stats.every((info) => info.mtimeMs >= buildStartedAt);
      const buildChanged = signature !== initialSignature;

      if (artifactsAreFresh || buildChanged) {
        return signature;
      }
    }

    await wait(pollIntervalMs);
  }

  throw new Error('Timed out waiting for the Electron build artifacts to be emitted.');
}

function scheduleElectronRestart() {
  if (shuttingDown || restartingElectron) {
    pendingElectronRestart = true;
    return;
  }

  if (!electronChild) {
    launchElectron();
    return;
  }

  clearTimeout(restartTimer ?? undefined);
  restartTimer = setTimeout(() => {
    if (!electronChild || shuttingDown) {
      return;
    }

    restartingElectron = true;
    electronChild.kill('SIGTERM');

    setTimeout(() => {
      if (restartingElectron && electronChild && !electronChild.killed) {
        electronChild.kill('SIGKILL');
      }
    }, 3_000);
  }, restartDebounceMs);
}

function startBuildWatcher() {
  buildWatcherTimer = setInterval(async () => {
    if (shuttingDown) {
      return;
    }

    const signature = await readBuildSignature();
    if (!signature) {
      return;
    }

    if (lastBuildSignature === null) {
      lastBuildSignature = signature;
      return;
    }

    if (signature !== lastBuildSignature) {
      lastBuildSignature = signature;
      scheduleElectronRestart();
    }
  }, pollIntervalMs);
}

function terminateChild(child, signal = 'SIGTERM') {
  if (!child || child.killed) {
    return;
  }

  try {
    child.kill(signal);
  } catch {
    // Ignore shutdown races.
  }
}

function cleanup(exitCode = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  clearInterval(buildWatcherTimer ?? undefined);
  clearTimeout(restartTimer ?? undefined);

  terminateChild(electronChild, 'SIGTERM');
  terminateChild(mainWatchChild, 'SIGTERM');
  terminateChild(rendererChild, 'SIGTERM');

  setTimeout(() => {
    terminateChild(electronChild, 'SIGKILL');
    terminateChild(mainWatchChild, 'SIGKILL');
    terminateChild(rendererChild, 'SIGKILL');
  }, 3_000).unref();

  if (exitCode !== null) {
    process.exitCode = exitCode;
  }
}

function attachWatcherExit(child, name) {
  child.on('exit', (code, signal) => {
    if (shuttingDown) {
      return;
    }

    const detail = signal ? `signal ${signal}` : `code ${code ?? 0}`;
    console.error(`[dev-electron] ${name} exited unexpectedly (${detail}).`);
    cleanup(code ?? 1);
  });
}

async function main() {
  const initialBuildSignature = await readBuildSignature();
  const buildStartedAt = Date.now();

  rendererChild = launchRenderer();
  mainWatchChild = launchMainWatch();

  attachWatcherExit(rendererChild, 'Renderer dev server');
  attachWatcherExit(mainWatchChild, 'Electron TypeScript watcher');

  const readyBuildSignature = await Promise.all([
    waitForServerReady(readinessTimeoutMs),
    waitForBuildReady({
      timeoutMs: readinessTimeoutMs,
      initialSignature: initialBuildSignature,
      buildStartedAt,
    }),
  ]).then(([, signature]) => signature);

  lastBuildSignature = readyBuildSignature;
  startBuildWatcher();
  launchElectron();
}

process.on('SIGINT', () => cleanup(0));
process.on('SIGTERM', () => cleanup(0));
process.on('uncaughtException', (error) => {
  console.error('[dev-electron] Uncaught exception:', error);
  cleanup(1);
});
process.on('unhandledRejection', (error) => {
  console.error('[dev-electron] Unhandled rejection:', error);
  cleanup(1);
});

void main().catch((error) => {
  console.error('[dev-electron] Failed to start dev loop:', error);
  cleanup(1);
});
