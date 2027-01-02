import path from 'node:path';
import { app } from 'electron';
import type { AnonsurfCommandRequest, AnonsurfStreamRequest, AppInfo, BackendDependencyInfo, CommandEnvelope, ToolBackendInfo } from '../core/ipc-contract.js';
import { pathExists, resolveBinary, resolvePythonBinary, runElevatedCommand, runProcess, shellQuote, stageScriptToTempDir } from '../core/utils.js';
import { createBackendError, classifyMessage } from '../core/error-normalization.js';
import type { NormalizedNativeStreamPayload } from '../core/streams/base.js';

const DEFAULT_TIMEOUT_MS = 30_000;

type BackendStatus = 'ready' | 'missing_backend' | 'missing_dependencies';

interface AnonsurfBackendResolution {
  primary: string | null;
  dependencies: BackendDependencyInfo[];
  status: BackendStatus;
  notes: string[];
}

function candidateRoots(): string[] {
  const appPath = app.getAppPath();
  const cwd = process.cwd();
  return [...new Set([appPath, path.resolve(appPath, '..'), cwd, process.resourcesPath])];
}

function backendCandidates(): string[] {
  return candidateRoots().flatMap((root) => [
    path.join(root, 'backends', 'anonsurf', 'anonsurf.py'),
    path.join(root, 'backend', 'anonsurf.py'),
  ]);
}

async function resolveBackendScript(): Promise<string | null> {
  for (const filePath of backendCandidates()) {
    if (await pathExists(filePath)) {
      return filePath;
    }
  }
  return null;
}

async function probeDependencies(): Promise<BackendDependencyInfo[]> {
  const pythonLabel = process.env.ANONSURF_PYTHON || 'python3';
  const [pythonBinary, tor, pfctl, launchctl, networksetup, scutil, obfs4proxy] = await Promise.all([
    resolvePythonBinary({ envOverride: process.env.ANONSURF_PYTHON }),
    resolveBinary('tor'),
    resolveBinary('pfctl'),
    resolveBinary('launchctl'),
    resolveBinary('networksetup'),
    resolveBinary('scutil'),
    resolveBinary('obfs4proxy'),
  ]);
  return [
    { name: pythonLabel, found: Boolean(pythonBinary), path: pythonBinary, requiredFor: 'Backend runner' },
    { name: 'tor', found: Boolean(tor), path: tor, requiredFor: 'Tor daemon' },
    { name: 'pfctl', found: Boolean(pfctl), path: pfctl, requiredFor: 'PF rules' },
    { name: 'launchctl', found: Boolean(launchctl), path: launchctl, requiredFor: 'Launch daemon control' },
    { name: 'networksetup', found: Boolean(networksetup), path: networksetup, requiredFor: 'System proxy setup' },
    { name: 'scutil', found: Boolean(scutil), path: scutil, requiredFor: 'DNS refresh' },
    { name: 'obfs4proxy', found: Boolean(obfs4proxy), path: obfs4proxy, requiredFor: 'Bridge transport', optional: true },
  ];
}

async function inspectBackend(): Promise<AnonsurfBackendResolution> {
  const primary = await resolveBackendScript();
  const dependencies = await probeDependencies();
  const requiredMissing = dependencies.filter((entry) => !entry.optional && !entry.found);
  const notes: string[] = [];

  if (!primary) {
    notes.push('Expected anonsurf.py in merged backends or legacy backend path.');
    return { primary, dependencies, status: 'missing_backend', notes };
  }

  if (requiredMissing.length > 0) {
    notes.push(`Install required tools: ${requiredMissing.map((entry) => entry.name).join(', ')}`);
    return { primary, dependencies, status: 'missing_dependencies', notes };
  }

  return { primary, dependencies, status: 'ready', notes };
}

function tryParseEnvelope(raw: string): CommandEnvelope | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const candidates = [trimmed];
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as CommandEnvelope;
    } catch {
      // keep trying
    }
  }

  return null;
}

function parseJsonOrFallback(action: string, stdout: string, stderr: string, durationMs: number): CommandEnvelope {
  const parsed = tryParseEnvelope(stdout) ?? tryParseEnvelope(stderr);
  if (parsed) {
    return {
      ...parsed,
      tool: 'anonsurf',
      action,
      meta: {
        ...parsed.meta,
        durationMs,
      },
    };
  }

  const rawMessage = stderr.trim() || stdout.trim();
  const message = rawMessage || 'Anonsurf backend did not return valid JSON.';
  const type = /user canceled|cancelled|canceled/i.test(rawMessage)
    ? 'user_cancelled'
    : /execution error|not authorized|administrator privileges/i.test(rawMessage)
      ? 'privilege_error'
      : rawMessage
        ? 'backend_output_error'
        : 'parse_error';

  return {
    ok: false,
    tool: 'anonsurf',
    action,
    timestamp: new Date().toISOString(),
    message,
    warnings: [],
    error: { ...classifyMessage(message), details: { stdout, stderr } },
    meta: {
      durationMs,
    },
  };
}

async function buildArgsForRequest(request: AnonsurfCommandRequest): Promise<{ args: string[]; cleanup?: () => Promise<void> }> {
  if (request.action === 'start') {
    return { args: request.payload?.force ? ['--force'] : [] };
  }

  if (request.action === 'init') {
    return { args: request.payload?.torUser ? ['--tor-user', request.payload.torUser] : [] };
  }

  if (request.action === 'config-save') {
    const payload = request.payload ?? {};
    if (payload.filePath) {
      return { args: ['--file', payload.filePath] };
    }
    if (payload.inlineBase64) {
      return { args: ['--inline-base64', payload.inlineBase64] };
    }
    return { args: [] };
  }

  if (request.action === 'import-bridges') {
    const payload = request.payload ?? {};
    const args: string[] = [];
    if (payload.filePath) {
      args.push('--file', payload.filePath);
    } else if (payload.linesBase64) {
      args.push('--lines-base64', payload.linesBase64);
    }
    if (payload.replace) args.push('--replace');
    if (payload.transport?.trim()) args.push('--transport', payload.transport.trim());
    return { args };
  }

  if (request.action === 'pf-apply') {
    const payload = request.payload ?? {};
    if (payload.filePath) return { args: ['--file', payload.filePath] };
    if (payload.inlineBase64) return { args: ['--inline-base64', payload.inlineBase64] };
    return { args: [] };
  }

  return { args: 'args' in request ? (request.args ?? []) : [] };
}


export async function getAnonsurfBackendInfo(): Promise<ToolBackendInfo> {
  const inspected = await inspectBackend();
  return {
    tool: 'anonsurf',
    available: inspected.status === 'ready',
    engine: 'python',
    status: inspected.status,
    notes: inspected.notes,
    dependencies: inspected.dependencies,
    paths: {
      primary: inspected.primary,
      alternates: backendCandidates(),
    },
  };
}

export async function runAnonsurfCommand(request: AnonsurfCommandRequest): Promise<CommandEnvelope> {
  const inspected = await inspectBackend();
  if (!inspected.primary) {
    return {
      ok: false,
      tool: 'anonsurf',
      action: request.action,
      timestamp: new Date().toISOString(),
      message: 'Anonsurf backend script was not found.',
      warnings: [],
      error: createBackendError('missing_backend', 'Expected anonsurf.py in merged backends or legacy backend path.'),
    };
  }

  if (inspected.status === 'missing_dependencies') {
    const missing = inspected.dependencies.filter((entry) => !entry.optional && !entry.found).map((entry) => entry.name);
    return {
      ok: false,
      tool: 'anonsurf',
      action: request.action,
      timestamp: new Date().toISOString(),
      message: `Anonsurf backend dependencies are missing: ${missing.join(', ')}`,
      warnings: inspected.notes,
      error: createBackendError('missing_dependencies', `Install required tools before running Anonsurf: ${missing.join(', ')}`, inspected.dependencies),
      meta: {
        engine: 'python',
      },
    };
  }

  const pythonBinary = await resolvePythonBinary({
    privileged: Boolean(request.privileged),
    envOverride: process.env.ANONSURF_PYTHON,
  });
  if (!pythonBinary) {
    return {
      ok: false,
      tool: 'anonsurf',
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

  const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const normalized = await buildArgsForRequest(request);
  const staged = request.privileged
    ? await stageScriptToTempDir(inspected.primary, 'anonsurf.py', 'privacy-suite-anonsurf-')
    : null;
  const runnableScript = staged ? staged.stagedPath : inspected.primary;
  const args = ['--json', ...(request.profile ? ['--profile', request.profile] : []), request.action, ...normalized.args];
  const fullCommand = [pythonBinary, runnableScript, ...args];
  const startedAt = Date.now();
  const cwd = process.env.HOME || process.cwd();

  try {
    const result = request.privileged
      ? await runElevatedCommand(fullCommand.map(shellQuote).join(' '), timeoutMs, { cwd })
      : await runProcess(fullCommand[0], fullCommand.slice(1), timeoutMs, { cwd });

    const envelope = parseJsonOrFallback(request.action, result.stdout, result.stderr, Date.now() - startedAt);
    envelope.meta = {
      ...envelope.meta,
      command: fullCommand,
      elevated: Boolean(request.privileged),
      exitCode: result.code,
      engine: 'python',
    };
    return envelope;
  } finally {
    await staged?.cleanup();
    await normalized.cleanup?.();
  }
}

export async function getAnonsurfAppInfo(base: Omit<AppInfo, 'backends'>): Promise<AppInfo> {
  return {
    ...base,
    backends: {
      anonsurf: await getAnonsurfBackendInfo(),
      multitor: {
        tool: 'multitor',
        available: false,
        status: 'missing_backend',
        notes: ['Not loaded in this helper.'],
        paths: { primary: null, alternates: [] },
      },
    },
  };
}


export async function resolveAnonsurfNativeStream(request: AnonsurfStreamRequest): Promise<{ command: string; args: string[]; cwd?: string; env?: NodeJS.ProcessEnv } | null> {
  if (request.privileged) {
    return null;
  }

  const inspected = await inspectBackend();
  if (inspected.status !== 'ready' || !inspected.primary) {
    return null;
  }

  const intervalSeconds = Math.max(1, Math.round((request.intervalMs ?? (request.kind === 'logs' ? 4_000 : 5_000)) / 1000));
  const args = ['--json', ...(request.profile ? ['--profile', request.profile] : [])];

  if (request.kind === 'logs') {
    const lineCount = Number.parseInt(request.args?.[1] ?? '120', 10);
    args.push('logs', '--json-stream', '--lines', Number.isFinite(lineCount) ? String(lineCount) : '120', '--interval', String(intervalSeconds));
  } else {
    args.push('status', '--json-stream', '--interval', String(intervalSeconds));
  }

  const pythonBinary = await resolvePythonBinary({ envOverride: process.env.ANONSURF_PYTHON });
  if (!pythonBinary) {
    return null;
  }

  return {
    command: pythonBinary,
    args: [inspected.primary, ...args],
    cwd: process.env.HOME || process.cwd(),
    env: {
      ...process.env,
      PYTHONUNBUFFERED: '1',
    },
  };
}

export function normalizeAnonsurfNativeStreamPayload(payload: unknown, request: AnonsurfStreamRequest): NormalizedNativeStreamPayload | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const parsed = payload as Record<string, unknown>;
  const event = typeof parsed.event === 'string' ? parsed.event : '';
  const timestamp = typeof parsed.timestamp === 'string' ? parsed.timestamp : new Date().toISOString();

  if (event === 'status_snapshot') {
    const data = parsed.data && typeof parsed.data === 'object' ? parsed.data as Record<string, unknown> : parsed;
    return {
      envelope: {
        ok: true,
        tool: 'anonsurf',
        action: 'status',
        timestamp,
        message: 'Anonsurf status snapshot collected.',
        warnings: [],
        data,
        meta: {
          engine: 'python',
        },
      },
      nativePayload: {
        event: 'status_snapshot',
        timestamp,
        data,
      },
    };
  }

  if (event === 'logs_snapshot') {
    const data = parsed.data && typeof parsed.data === 'object' ? parsed.data as Record<string, unknown> : parsed;
    return {
      envelope: {
        ok: true,
        tool: 'anonsurf',
        action: 'logs',
        timestamp,
        message: 'Anonsurf log snapshot collected.',
        warnings: [],
        data,
        meta: {
          engine: 'python',
        },
      },
      nativePayload: {
        event: 'logs_snapshot',
        timestamp,
        data,
      },
    };
  }

  if (parsed.ok === false) {
    const message = typeof parsed.message === 'string' ? parsed.message : 'Anonsurf stream event failed.';
    return {
      envelope: {
        ok: false,
        tool: 'anonsurf',
        action: request.kind,
        timestamp,
        message,
        warnings: [],
        error: classifyMessage(message),
        data: parsed,
        meta: {
          engine: 'python',
        },
      },
    };
  }

  return null;
}
