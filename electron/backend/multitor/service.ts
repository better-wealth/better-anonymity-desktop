import { chmod, copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { app } from 'electron';
import type { BackendDependencyInfo, CommandEnvelope, MultitorCommandRequest, MultitorStreamRequest, ToolBackendInfo } from '../core/ipc-contract.js';
import { pathExists, resolveBinary, runElevatedCommand, runProcess, shellQuote } from '../core/utils.js';
import { createBackendError, classifyMessage } from '../core/error-normalization.js';
import type { NormalizedNativeStreamPayload } from '../core/streams/base.js';

const DEFAULT_TIMEOUT_MS = 30_000;

type BackendStatus = 'ready' | 'missing_backend' | 'missing_dependencies';
type Engine = 'python' | 'bash';

interface EngineInspection {
  engine: Engine;
  script: string | null;
  dependencies: BackendDependencyInfo[];
  requiredMissing: BackendDependencyInfo[];
}

interface MultitorBackendResolution {
  chosenEngine: Engine | null;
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

function bashCandidates(): string[] {
  return candidateRoots().flatMap((root) => [
    path.join(root, 'backends', 'multitor', 'multitor-macos.sh'),
    path.join(root, 'scripts', 'multitor-macos.sh'),
  ]);
}

async function resolvePrimary(engine: Engine): Promise<string | null> {
  const candidates = engine === 'python' ? pythonCandidates() : bashCandidates();
  for (const filePath of candidates) {
    if (await pathExists(filePath)) {
      return filePath;
    }
  }
  return null;
}

async function inspectEngine(engine: Engine): Promise<EngineInspection> {
  const script = await resolvePrimary(engine);
  const binaryNames = engine === 'python'
    ? ['python3', 'tor', 'haproxy', 'privoxy', 'nc', 'openssl', 'curl']
    : ['bash', 'tor', 'haproxy', 'privoxy', 'nc', 'openssl', 'curl'];
  const descriptions: Record<string, string> = {
    python3: 'Python backend runner',
    bash: 'Shell backend runner',
    tor: 'Tor daemon',
    haproxy: 'Load balancer',
    privoxy: 'HTTP proxy bridge',
    nc: 'Port checks',
    openssl: 'Control password generation',
    curl: 'Verification checks',
  };
  const dependencies: BackendDependencyInfo[] = await Promise.all(binaryNames.map(async (name) => ({
    name,
    found: Boolean(await resolveBinary(name)),
    path: await resolveBinary(name),
    requiredFor: descriptions[name],
  })));
  dependencies.push({ name: 'obfs4proxy', found: Boolean(await resolveBinary('obfs4proxy')), path: await resolveBinary('obfs4proxy'), requiredFor: 'Bridge transport', optional: true });
  dependencies.push({ name: 'snowflake-client', found: Boolean(await resolveBinary('snowflake-client')), path: await resolveBinary('snowflake-client'), requiredFor: 'Snowflake bridge transport', optional: true });
  const requiredMissing = dependencies.filter((entry) => !entry.optional && !entry.found);
  return { engine, script, dependencies, requiredMissing };
}

async function inspectBackend(preferredEngine?: Engine): Promise<MultitorBackendResolution> {
  const pythonInspection = await inspectEngine('python');
  const bashInspection = await inspectEngine('bash');
  const inspections = preferredEngine === 'bash' ? [bashInspection, pythonInspection] : [pythonInspection, bashInspection];
  const availableScripts = inspections.filter((item) => item.script);
  if (availableScripts.length === 0) {
    return {
      chosenEngine: null,
      primary: null,
      status: 'missing_backend',
      notes: ['Expected Multi-Tor scripts in merged backends or legacy scripts path.'],
      dependencies: inspections[0].dependencies,
    };
  }

  const readyEngine = inspections.find((item) => item.script && item.requiredMissing.length === 0);
  if (readyEngine) {
    const fallbackMissing = inspections.filter((item) => item.script && item.engine !== readyEngine.engine && item.requiredMissing.length > 0);
    const notes = fallbackMissing.length > 0
      ? fallbackMissing.map((item) => `${item.engine} engine missing: ${item.requiredMissing.map((entry) => entry.name).join(', ')}`)
      : [];
    return {
      chosenEngine: readyEngine.engine,
      primary: readyEngine.script,
      status: 'ready',
      notes,
      dependencies: readyEngine.dependencies,
    };
  }

  const chosen = availableScripts[0];
  return {
    chosenEngine: chosen.engine,
    primary: chosen.script,
    status: 'missing_dependencies',
    notes: [`Install required tools before running Multi-Tor: ${chosen.requiredMissing.map((entry) => entry.name).join(', ')}`],
    dependencies: chosen.dependencies,
  };
}


async function stageBackendScript(sourcePath: string, engine: Engine): Promise<string> {
  const stagedDirectory = path.join(app.getPath('userData'), 'runtime-backends', 'multitor');
  const fileName = engine === 'python' ? 'multitor_macos.py' : 'multitor-macos.sh';
  const stagedPath = path.join(stagedDirectory, fileName);
  await mkdir(stagedDirectory, { recursive: true });
  await copyFile(sourcePath, stagedPath);
  await chmod(stagedPath, 0o755);
  return stagedPath;
}

async function buildCommand(request: MultitorCommandRequest, engine: Engine, script: string): Promise<string[]> {
  const action = request.action;

  const rawArgs = 'args' in request ? (request.args ?? []) : [];
  const structuredArgs = (() => {
    switch (request.action) {
      case 'init':
        return [String(request.payload.instances)];
      case 'validate':
        return request.payload?.externalConfigPath ? ['--config', request.payload.externalConfigPath] : [];
      case 'install-launchd':
        return request.payload?.serviceName ? ['--service-name', request.payload.serviceName] : [];
      case 'uninstall-launchd':
        return request.payload?.serviceName ? ['--service-name', request.payload.serviceName] : [];
      case 'policy-resolve':
        return [request.payload.policyName];
      default:
        return rawArgs;
    }
  })();

  if (engine === 'python') {
    return ['python3', script, action, ...structuredArgs];
  }

  const bashFlagMap: Record<string, string[]> = {
    validate: ['bash', '-n', script],
    init: ['bash', script, '--init', ...(structuredArgs.length ? structuredArgs : ['4'])],
    status: ['bash', script, '--status'],
    kill: ['bash', script, '--kill'],
    'new-id': ['bash', script, '--new-id', ...(structuredArgs.length ? structuredArgs : ['all'])],
    verify: ['bash', script, '--status'],
    logs: ['bash', script, '--status'],
    traffic: ['bash', script, '--monitor'],
    'install-launchd': ['bash', script, '--status', ...structuredArgs],
    'uninstall-launchd': ['bash', script, '--status', ...structuredArgs],
    'policy-list': ['bash', script, '--status'],
    'policy-resolve': ['bash', script, '--status', ...structuredArgs],
    'config-example': ['bash', script, '--help'],
  };

  return bashFlagMap[action] ?? ['bash', script, '--help'];
}

function buildEnvelope(request: MultitorCommandRequest, command: string[] | null, stdout: string, stderr: string, code: number, durationMs: number, engine: Engine): CommandEnvelope {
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
      engine,
      durationMs,
    },
  };
}

export async function getMultitorBackendInfo(): Promise<ToolBackendInfo> {
  const inspected = await inspectBackend();
  return {
    tool: 'multitor',
    available: inspected.status === 'ready',
    engine: inspected.chosenEngine ?? undefined,
    status: inspected.status,
    notes: inspected.notes,
    dependencies: inspected.dependencies,
    paths: {
      primary: inspected.primary,
      alternates: [...pythonCandidates(), ...bashCandidates()],
    },
  };
}

export async function runMultitorCommand(request: MultitorCommandRequest): Promise<CommandEnvelope> {
  const preferredEngine = request.engine === 'bash' ? 'bash' : 'python';
  const inspected = await inspectBackend(preferredEngine);
  if (!inspected.primary || !inspected.chosenEngine) {
    return {
      ok: false,
      tool: 'multitor',
      action: request.action,
      timestamp: new Date().toISOString(),
      message: 'Multi-Tor backend script was not found.',
      warnings: [],
      error: createBackendError('missing_backend', 'Expected Multi-Tor scripts in merged backends or legacy scripts path.'),
      meta: {
        engine: preferredEngine,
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
        engine: inspected.chosenEngine,
      },
    };
  }

  const runnableScript = request.privileged ? await stageBackendScript(inspected.primary, inspected.chosenEngine) : inspected.primary;
  const command = await buildCommand(request, inspected.chosenEngine, runnableScript);
  const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const startedAt = Date.now();
  const cwd = process.env.HOME || app.getPath('home');
  const result = request.privileged
    ? await runElevatedCommand(command.map(shellQuote).join(' '), timeoutMs, { cwd })
    : await runProcess(command[0], command.slice(1), timeoutMs, { cwd });

  return buildEnvelope(request, command, result.stdout, result.stderr, result.code, Date.now() - startedAt, inspected.chosenEngine);
}


export async function resolveMultitorNativeStream(request: MultitorStreamRequest): Promise<{ command: string; args: string[]; cwd?: string; env?: NodeJS.ProcessEnv } | null> {
  if (request.privileged) {
    return null;
  }

  const preferredEngine = request.engine === 'bash' ? 'bash' : 'python';
  const inspected = await inspectBackend(preferredEngine);
  if (inspected.status !== 'ready' || !inspected.primary || !inspected.chosenEngine) {
    return null;
  }
  if (inspected.chosenEngine !== 'python') {
    return null;
  }

  const intervalSeconds = Math.max(1, Math.round((request.intervalMs ?? (request.kind === 'traffic' ? 1_500 : request.kind === 'logs' ? 5_000 : 8_000)) / 1000));
  const command = ['python3', inspected.primary];

  if (request.kind === 'traffic') {
    const widthIndex = request.args?.findIndex((value) => value === '--width') ?? -1;
    const widthValue = widthIndex >= 0 ? request.args?.[widthIndex + 1] : undefined;
    const width = Number.parseInt(widthValue ?? '32', 10);
    return {
      command: command[0],
      args: [command[1], 'traffic', '--json-stream', '--interval', String(intervalSeconds), '--width', Number.isFinite(width) ? String(width) : '32', ...(request.args ?? [])],
      cwd: process.env.HOME || app.getPath('home'),
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
    };
  }

  if (request.kind === 'logs') {
    const linesIndex = request.args?.findIndex((value) => value === '--lines' || value === '-n') ?? -1;
    const linesValue = linesIndex >= 0 ? request.args?.[linesIndex + 1] : undefined;
    const lines = Number.parseInt(linesValue ?? '60', 10);
    return {
      command: command[0],
      args: [command[1], 'logs', '--json-stream', '--interval', String(intervalSeconds), '--lines', Number.isFinite(lines) ? String(lines) : '60', ...(request.args ?? [])],
      cwd: process.env.HOME || app.getPath('home'),
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
    };
  }

  return {
    command: command[0],
    args: [command[1], 'status', '--json-stream', '--interval', String(intervalSeconds), ...(request.args ?? [])],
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
