import path from 'node:path';
import { app } from 'electron';
import type { BackendDependencyInfo, CommandEnvelope, MultitorCommandRequest, MultitorStreamRequest, ToolBackendInfo } from '../core/ipc-contract.js';
import { pathExists, resolveBinary, resolvePythonBinary, runElevatedCommand, runProcess, shellQuote, stageScriptToTempDir } from '../core/utils.js';
import { createBackendError, classifyMessage } from '../core/error-normalization.js';
import type { NormalizedNativeStreamPayload } from '../core/streams/base.js';

const DEFAULT_TIMEOUT_MS = 30_000;

type BackendStatus = 'ready' | 'missing_backend' | 'missing_dependencies';

interface MultitorBackendResolution {
  primary: string | null;
  status: BackendStatus;
  notes: string[];
  dependencies: BackendDependencyInfo[];
}

function candidateRoots(): string[] {
  const appPath = app.getAppPath();
  const cwd = process.cwd();
  return [...new Set([appPath, path.resolve(appPath, '..'), cwd, process.resourcesPath])];
}

function pythonCandidates(): string[] {
  return candidateRoots().flatMap((root) => [
    path.join(root, 'backends', 'multitor', 'multitor_macos.py'),
    path.join(root, 'scripts', 'multitor_macos.py'),
  ]);
}

async function resolvePrimary(): Promise<string | null> {
  for (const filePath of pythonCandidates()) {
    if (await pathExists(filePath)) {
      return filePath;
    }
  }
  return null;
}

async function probeDependencies(): Promise<BackendDependencyInfo[]> {
  const specs: Array<{ name: string; requiredFor: string; optional?: boolean }> = [
    { name: 'python3', requiredFor: 'Python backend runner' },
    { name: 'tor', requiredFor: 'Tor daemon' },
    { name: 'haproxy', requiredFor: 'Load balancer' },
    { name: 'privoxy', requiredFor: 'HTTP proxy bridge' },
    { name: 'nc', requiredFor: 'Port checks' },
    { name: 'openssl', requiredFor: 'Control password generation' },
    { name: 'curl', requiredFor: 'Verification checks' },
    { name: 'obfs4proxy', requiredFor: 'Bridge transport', optional: true },
    { name: 'snowflake-client', requiredFor: 'Snowflake bridge transport', optional: true },
  ];

  const resolvedPaths = await Promise.all(
    specs.map((spec) => (spec.name === 'python3' ? resolvePythonBinary() : resolveBinary(spec.name))),
  );

  return specs.map((spec, index) => {
    const resolvedPath = resolvedPaths[index];
    return {
      name: spec.name,
      found: Boolean(resolvedPath),
      path: resolvedPath,
      requiredFor: spec.requiredFor,
      ...(spec.optional ? { optional: true } : {}),
    };
  });
}

async function inspectBackend(): Promise<MultitorBackendResolution> {
  const [primary, dependencies] = await Promise.all([resolvePrimary(), probeDependencies()]);
  if (!primary) {
    return {
      primary: null,
      status: 'missing_backend',
      notes: ['Expected multitor_macos.py in merged backends or legacy scripts path.'],
      dependencies,
    };
  }

  const requiredMissing = dependencies.filter((entry) => !entry.optional && !entry.found);
  if (requiredMissing.length > 0) {
    return {
      primary,
      status: 'missing_dependencies',
      notes: [`Install required tools before running Multi-Tor: ${requiredMissing.map((entry) => entry.name).join(', ')}`],
      dependencies,
    };
  }

  return {
    primary,
    status: 'ready',
    notes: [],
    dependencies,
  };
}

export function buildCommand(request: MultitorCommandRequest, pythonBinary: string, script: string): string[] {
  const rawArgs = 'args' in request ? (request.args ?? []) : [];
  const structuredArgs = (() => {
    switch (request.action) {
      case 'init':
        return ['--count', String(request.payload.instances)];
      case 'validate':
        return request.payload?.externalConfigPath ? ['--config', request.payload.externalConfigPath] : [];
      case 'install-launchd':
      case 'uninstall-launchd':
        return [];
      case 'policy-resolve': {
        const args: string[] = [];
        if (request.payload.app?.trim()) args.push('--app', request.payload.app.trim());
        if (request.payload.host?.trim()) args.push('--host', request.payload.host.trim());
        if (request.payload.url?.trim()) args.push('--url', request.payload.url.trim());
        if (args.length === 0 && request.payload.policyName?.trim()) {
          const fallback = request.payload.policyName.trim();
          if (/^https?:\/\//i.test(fallback)) {
            args.push('--url', fallback);
          } else if (fallback.includes('.')) {
            args.push('--host', fallback);
          } else {
            args.push('--app', fallback);
          }
        }
        return args;
      }
      default:
        return rawArgs;
    }
  })();

  return [pythonBinary, script, request.action, ...structuredArgs];
}

function buildEnvelope(
  request: MultitorCommandRequest,
  command: string[] | null,
  stdout: string,
  stderr: string,
  code: number,
  durationMs: number,
): CommandEnvelope {
  let data: unknown = undefined;
  if (stdout.trim().startsWith('{') || stdout.trim().startsWith('[')) {
    try {
      data = JSON.parse(stdout);
    } catch {
      data = { stdout, stderr };
    }
  } else if (stdout.trim()) {
    data = { stdout, stderr };
  }

  const parsed = data && typeof data === 'object' ? data as Record<string, unknown> : null;
  const issues = Array.isArray(parsed?.issues)
    ? parsed.issues.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  const validationFailure = request.action === 'validate' && issues.length > 0;
  const failureMessage = validationFailure
    ? issues.join('\n')
    : stderr || (typeof parsed?.stderr === 'string' && parsed.stderr.trim() ? parsed.stderr : '') || 'Multi-Tor command failed.';

  return {
    ok: code === 0,
    tool: 'multitor',
    action: request.action,
    timestamp: new Date().toISOString(),
    message: code === 0
      ? request.action === 'validate'
        ? 'Multi-Tor validation passed.'
        : `Multi-Tor ${request.action} completed.`
      : validationFailure
        ? 'Multi-Tor validation found configuration or dependency issues.'
        : `Multi-Tor ${request.action} failed.`,
    warnings: [],
    data,
    error: code === 0 ? undefined : {
      type: validationFailure ? 'validation_failed' : 'command_failed',
      message: failureMessage,
      details: validationFailure ? { issues, binaries: parsed?.binaries } : undefined,
    },
    meta: {
      command: command ?? [],
      elevated: Boolean(request.privileged),
      exitCode: code,
      engine: 'python',
      durationMs,
    },
  };
}

export async function getMultitorBackendInfo(): Promise<ToolBackendInfo> {
  const inspected = await inspectBackend();
  return {
    tool: 'multitor',
    available: inspected.status === 'ready',
    engine: 'python',
    status: inspected.status,
    notes: inspected.notes,
    dependencies: inspected.dependencies,
    paths: {
      primary: inspected.primary,
      alternates: pythonCandidates(),
    },
  };
}

export async function runMultitorCommand(request: MultitorCommandRequest): Promise<CommandEnvelope> {
  const inspected = await inspectBackend();
  if (!inspected.primary) {
    return {
      ok: false,
      tool: 'multitor',
      action: request.action,
      timestamp: new Date().toISOString(),
      message: 'Multi-Tor backend script was not found.',
      warnings: [],
      error: createBackendError('missing_backend', 'Expected multitor_macos.py in merged backends or legacy scripts path.'),
      meta: {
        engine: 'python',
      },
    };
  }

  if (inspected.status === 'missing_dependencies') {
    const missing = inspected.dependencies.filter((entry) => !entry.optional && !entry.found).map((entry) => entry.name);
    return {
      ok: false,
      tool: 'multitor',
      action: request.action,
      timestamp: new Date().toISOString(),
      message: `Multi-Tor backend dependencies are missing: ${missing.join(', ')}`,
      warnings: inspected.notes,
      error: createBackendError('missing_dependencies', `Install required tools before running Multi-Tor: ${missing.join(', ')}`, inspected.dependencies),
      meta: {
        engine: 'python',
      },
    };
  }

  const pythonBinary = await resolvePythonBinary({ privileged: Boolean(request.privileged) });
  if (!pythonBinary) {
    return {
      ok: false,
      tool: 'multitor',
      action: request.action,
      timestamp: new Date().toISOString(),
      message: request.privileged
        ? 'No trusted python3 binary found in allowlisted system paths for privileged execution.'
        : 'Python 3 binary was not found.',
      warnings: [],
      error: createBackendError('missing_dependencies', 'Install Python 3 in /opt/homebrew/bin, /usr/local/bin, or /usr/bin.'),
      meta: {
        engine: 'python',
      },
    };
  }

  const staged = request.privileged
    ? await stageScriptToTempDir(inspected.primary, 'multitor_macos.py', 'privacy-suite-multitor-')
    : null;
  const runnableScript = staged ? staged.stagedPath : inspected.primary;
  const command = buildCommand(request, pythonBinary, runnableScript);
  const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const startedAt = Date.now();
  const cwd = process.env.HOME || app.getPath('home');

  try {
    const result = request.privileged
      ? await runElevatedCommand(command.map(shellQuote).join(' '), timeoutMs, { cwd })
      : await runProcess(command[0], command.slice(1), timeoutMs, { cwd });

    return buildEnvelope(request, command, result.stdout, result.stderr, result.code, Date.now() - startedAt);
  } finally {
    await staged?.cleanup();
  }
}

export async function resolveMultitorNativeStream(request: MultitorStreamRequest): Promise<{ command: string; args: string[]; cwd?: string; env?: NodeJS.ProcessEnv } | null> {
  if (request.privileged) {
    return null;
  }

  const inspected = await inspectBackend();
  if (inspected.status !== 'ready' || !inspected.primary) {
    return null;
  }

  const pythonBinary = await resolvePythonBinary();
  if (!pythonBinary) {
    return null;
  }

  const intervalSeconds = Math.max(1, Math.round((request.intervalMs ?? (request.kind === 'traffic' ? 1_500 : request.kind === 'logs' ? 5_000 : 8_000)) / 1000));

  if (request.kind === 'traffic') {
    const widthIndex = request.args?.findIndex((value) => value === '--width') ?? -1;
    const widthValue = widthIndex >= 0 ? request.args?.[widthIndex + 1] : undefined;
    const width = Number.parseInt(widthValue ?? '32', 10);
    return {
      command: pythonBinary,
      args: [inspected.primary, 'traffic', '--json-stream', '--interval', String(intervalSeconds), '--width', Number.isFinite(width) ? String(width) : '32', ...(request.args ?? [])],
      cwd: process.env.HOME || app.getPath('home'),
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
    };
  }

  if (request.kind === 'logs') {
    const linesIndex = request.args?.findIndex((value) => value === '--lines' || value === '-n') ?? -1;
    const linesValue = linesIndex >= 0 ? request.args?.[linesIndex + 1] : undefined;
    const lines = Number.parseInt(linesValue ?? '60', 10);
    return {
      command: pythonBinary,
      args: [inspected.primary, 'logs', '--json-stream', '--interval', String(intervalSeconds), '--lines', Number.isFinite(lines) ? String(lines) : '60', ...(request.args ?? [])],
      cwd: process.env.HOME || app.getPath('home'),
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
    };
  }

  return {
    command: pythonBinary,
    args: [inspected.primary, 'status', '--json-stream', '--interval', String(intervalSeconds), ...(request.args ?? [])],
    cwd: process.env.HOME || app.getPath('home'),
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
  };
}

export function normalizeMultitorNativeStreamPayload(payload: unknown, request: MultitorStreamRequest): NormalizedNativeStreamPayload | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const parsed = payload as Record<string, unknown>;
  const event = typeof parsed.event === 'string' ? parsed.event : '';
  const timestamp = typeof parsed.timestamp === 'string' ? parsed.timestamp : new Date().toISOString();

  if (event === 'status_snapshot' || event === 'traffic_snapshot' || event === 'log_line') {
    const action = event === 'traffic_snapshot' ? 'traffic' : event === 'log_line' ? 'logs' : 'status';
    const message = action === 'status'
      ? 'Multi-Tor status snapshot collected.'
      : action === 'traffic'
        ? 'Multi-Tor traffic snapshot collected.'
        : 'Multi-Tor log event collected.';
    return {
      envelope: {
        ok: true,
        tool: 'multitor',
        action,
        timestamp,
        message,
        warnings: [],
        data: parsed,
        meta: {
          engine: 'python',
        },
      },
      nativePayload: parsed as never,
    };
  }

  if (parsed.ok === false) {
    const message = typeof parsed.message === 'string' ? parsed.message : 'Multi-Tor stream event failed.';
    return {
      envelope: {
        ok: false,
        tool: 'multitor',
        action: request.kind,
        timestamp,
        message,
        warnings: [],
        error: classifyMessage(message),
        data: parsed,
        meta: { engine: 'python' },
      },
    };
  }

  return null;
}
