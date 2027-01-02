import { spawn, type ChildProcess } from 'node:child_process';
import os from 'node:os';
import type { WebContents } from 'electron';
import type {
  CommandEnvelope,
  CommandRequest,
  NativeStreamPayload,
  NativeStreamStartedPayload,
  StreamEvent,
  StreamRequest,
  StreamTransport,
  ToolNamespace,
} from '../ipc-contract.js';
import { classifyMessage } from '../error-normalization.js';

export type DispatchCommand = (request: CommandRequest) => Promise<CommandEnvelope>;

export interface NativeStreamSpec {
  command: string;
  args: string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

export interface NormalizedNativeStreamPayload {
  envelope: CommandEnvelope;
  nativePayload?: NativeStreamPayload;
}

export interface ManagedSession {
  sessionId: string;
  sender: WebContents;
  senderId: number;
  request: StreamRequest;
  stopped: boolean;
  inFlight: boolean;
  timer: NodeJS.Timeout | null;
  tickCount: number;
  errorCount: number;
  unchangedCount: number;
  lastFingerprint: string | null;
  child: ChildProcess | null;
  nativeMode: boolean;
  stdoutBuffer: string;
  stderrBuffer: string;
}

function fingerprintEnvelope(payload: CommandEnvelope): string {
  return JSON.stringify({
    ok: payload.ok,
    action: payload.action,
    data: payload.data ?? null,
    error: payload.error ?? null,
  });
}

function safeWorkingDirectory(candidate?: string): string {
  if (candidate && candidate.trim()) {
    return candidate;
  }
  return process.env.HOME || os.homedir() || process.cwd();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function startedNativePayload(request: StreamRequest): NativeStreamStartedPayload {
  const payload: NativeStreamStartedPayload = {
    event: 'stream_started',
    stream: request.kind,
  };

  if (request.tool === 'anonsurf' && request.profile) {
    payload.profile = request.profile;
  }

  if (request.kind === 'logs') {
    const linesIndex = request.args?.findIndex((value) => value === '--lines' || value === '-n') ?? -1;
    const linesValue = linesIndex >= 0 ? request.args?.[linesIndex + 1] : undefined;
    const lines = Number.parseInt(linesValue ?? '', 10);
    if (Number.isFinite(lines)) {
      payload.lines = lines;
    }
  }

  return payload;
}

function nativePayloadFromEnvelope(request: StreamRequest, payload: CommandEnvelope): NativeStreamPayload | undefined {
  if (!payload.ok || !isRecord(payload.data)) {
    return undefined;
  }

  const event = typeof payload.data.event === 'string' ? payload.data.event : '';
  if (event === 'status_snapshot' || event === 'logs_snapshot' || event === 'traffic_snapshot' || event === 'log_line') {
    return payload.data as unknown as NativeStreamPayload;
  }

  if (request.tool === 'anonsurf' && request.kind === 'status') {
    return {
      event: 'status_snapshot',
      timestamp: payload.timestamp,
      data: payload.data,
    };
  }

  if (request.tool === 'anonsurf' && request.kind === 'logs') {
    return {
      event: 'logs_snapshot',
      timestamp: payload.timestamp,
      data: payload.data,
    };
  }

  return undefined;
}

export abstract class BaseStreamManager {
  protected readonly sessions = new Map<string, ManagedSession>();

  constructor(
    protected readonly tool: ToolNamespace,
    protected readonly dispatchCommand: DispatchCommand,
  ) {}

  abstract supports(request: StreamRequest): boolean;

  protected abstract defaultIntervalMs(request: StreamRequest): number;

  protected abstract toCommandRequest(request: StreamRequest, session: ManagedSession): CommandRequest;

  protected async createNativeStreamSpec(_request: StreamRequest, _session: ManagedSession): Promise<NativeStreamSpec | null> {
    return null;
  }

  protected parseNativePayload(_request: StreamRequest, _session: ManagedSession, _payload: unknown): NormalizedNativeStreamPayload | null {
    return null;
  }

  protected shouldEmitData(
    request: StreamRequest,
    session: ManagedSession,
    payload: CommandEnvelope,
    changed: boolean,
  ): boolean {
    if (!payload.ok) {
      return false;
    }
    if (request.kind === 'logs' || request.kind === 'traffic') {
      return true;
    }
    return changed || session.tickCount <= 1 || session.unchangedCount >= 4;
  }

  protected computeNextDelay(
    request: StreamRequest,
    session: ManagedSession,
    payload: CommandEnvelope,
    changed: boolean,
  ): number {
    const baseInterval = Math.max(750, request.intervalMs ?? this.defaultIntervalMs(request));

    if (!payload.ok) {
      return Math.min(baseInterval * Math.max(2, session.errorCount + 1), 15_000);
    }

    if (request.kind === 'traffic') {
      return Math.max(1_000, Math.min(baseInterval, 2_500));
    }

    if (!changed) {
      return Math.min(baseInterval + Math.min(session.unchangedCount, 5) * 1_000, baseInterval * 3);
    }

    return baseInterval;
  }

  protected send(session: ManagedSession, event: StreamEvent): void {
    if (!session.sender.isDestroyed()) {
      session.sender.send('privacy-suite:stream-event', event);
    }
  }

  start(sessionId: string, sender: WebContents, request: StreamRequest): { sessionId: string } {
    const session: ManagedSession = {
      sessionId,
      sender,
      senderId: sender.id,
      request,
      stopped: false,
      inFlight: false,
      timer: null,
      tickCount: 0,
      errorCount: 0,
      unchangedCount: 0,
      lastFingerprint: null,
      child: null,
      nativeMode: false,
      stdoutBuffer: '',
      stderrBuffer: '',
    };

    this.sessions.set(sessionId, session);
    void this.begin(session);
    return { sessionId };
  }

  stop(sessionId: string): { ok: boolean } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return { ok: false };
    }
    this.disposeSession(session, 'exit');
    return { ok: true };
  }

  stopForContents(webContents: WebContents): void {
    for (const session of this.sessions.values()) {
      if (session.senderId === webContents.id) {
        this.disposeSession(session, 'exit');
      }
    }
  }

  stopAll(): void {
    for (const session of this.sessions.values()) {
      this.disposeSession(session, 'exit');
    }
  }

  private emitStarted(session: ManagedSession, source: StreamTransport): void {
    this.send(session, {
      sessionId: session.sessionId,
      tool: session.request.tool,
      kind: session.request.kind,
      type: 'started',
      source,
      nativePayload: startedNativePayload(session.request),
      payload: {
        ok: true,
        tool: session.request.tool,
        action: session.request.kind,
        timestamp: new Date().toISOString(),
        message: `${session.request.tool} ${session.request.kind} stream manager started.`,
        warnings: [],
        meta: {
          sessionId: session.sessionId,
          engine: session.request.engine ?? 'python',
        },
      },
    });
  }

  private async begin(session: ManagedSession): Promise<void> {
    try {
      const nativeSpec = await this.createNativeStreamSpec(session.request, session);
      if (session.stopped) {
        return;
      }
      if (nativeSpec) {
        this.emitStarted(session, 'native');
        this.startNativeStream(session, nativeSpec);
        return;
      }
    } catch (error) {
      if (session.stopped) {
        return;
      }
      const message = error instanceof Error ? error.message : 'Failed to prepare native stream.';
      const structured = classifyMessage(message);
      this.send(session, {
        sessionId: session.sessionId,
        tool: session.request.tool,
        kind: session.request.kind,
        type: 'error',
        source: 'polling',
        error: structured.message,
        errorCode: structured.type,
        errorTitle: structured.title,
        remediation: structured.remediation,
        details: structured.details,
      });
    }

    if (session.stopped) {
      return;
    }
    this.emitStarted(session, 'polling');
    void this.tick(session);
  }

  private disposeSession(session: ManagedSession, type: 'exit' | 'error', error?: string): void {
    session.stopped = true;
    if (session.timer) {
      clearTimeout(session.timer);
      session.timer = null;
    }
    if (session.child && !session.child.killed) {
      session.child.kill('SIGTERM');
    }
    session.child = null;
    this.sessions.delete(session.sessionId);

    if (!session.sender.isDestroyed()) {
      this.send(session, {
        sessionId: session.sessionId,
        tool: session.request.tool,
        kind: session.request.kind,
        type,
        source: session.nativeMode ? 'native' : 'polling',
        error,
      });
    }
  }

  private scheduleNext(session: ManagedSession, delayMs: number): void {
    if (session.stopped || session.nativeMode) {
      return;
    }
    if (session.timer) {
      clearTimeout(session.timer);
    }
    session.timer = setTimeout(() => {
      void this.tick(session);
    }, delayMs);
  }

  private handleNativeChunk(session: ManagedSession, chunk: string, stream: 'stdout' | 'stderr'): void {
    const key = stream === 'stdout' ? 'stdoutBuffer' : 'stderrBuffer';
    session[key] += chunk;

    const parts = session[key].split(/\r?\n/);
    session[key] = parts.pop() ?? '';

    for (const rawLine of parts) {
      const line = rawLine.trim();
      if (!line) {
        continue;
      }
      try {
        const parsed = JSON.parse(line) as unknown;
        const payload = this.parseNativePayload(session.request, session, parsed);
        if (!payload) {
          continue;
        }
        this.sendNativeEnvelope(session, payload);
      } catch {
        // Non-JSON diagnostic line on stderr: ignore for line-framing (never re-append
        // to session.stderrBuffer, which would cause quadratic re-splitting on every chunk).
      }
    }
  }

  private startNativeStream(session: ManagedSession, spec: NativeStreamSpec): void {
    if (session.stopped) {
      return;
    }

    const child = spawn(spec.command, spec.args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: safeWorkingDirectory(spec.cwd),
      env: {
        ...process.env,
        HOME: process.env.HOME || os.homedir(),
        PYTHONUNBUFFERED: '1',
        ...(spec.env ?? {}),
      },
    });

    session.nativeMode = true;
    session.child = child;

    child.stdout.on('data', (chunk) => {
      this.handleNativeChunk(session, chunk.toString(), 'stdout');
    });

    child.stderr.on('data', (chunk) => {
      this.handleNativeChunk(session, chunk.toString(), 'stderr');
    });

    child.on('error', (error) => {
      if (session.stopped) {
        return;
      }
      const structured = classifyMessage(error.message);
      this.send(session, {
        sessionId: session.sessionId,
        tool: session.request.tool,
        kind: session.request.kind,
        type: 'error',
        source: 'native',
        error: structured.message,
        errorCode: structured.type,
        errorTitle: structured.title,
        remediation: structured.remediation,
        details: structured.details,
      });
      this.disposeSession(session, 'exit', structured.message);
    });

    child.on('close', (code) => {
      if (session.stopped) {
        return;
      }
      if ((code ?? 0) !== 0) {
        const message = session.stderrBuffer.trim() || `${session.request.tool} ${session.request.kind} stream exited with code ${code ?? 1}.`;
        const structured = classifyMessage(message);
        this.send(session, {
          sessionId: session.sessionId,
          tool: session.request.tool,
          kind: session.request.kind,
          type: 'error',
          source: 'native',
          error: structured.message,
          errorCode: structured.type,
          errorTitle: structured.title,
          remediation: structured.remediation,
          details: { exitCode: code ?? 1, stderr: session.stderrBuffer.trim() },
        });
        this.disposeSession(session, 'exit', structured.message);
        return;
      }
      this.disposeSession(session, 'exit');
    });
  }

  private sendNativeEnvelope(session: ManagedSession, normalized: NormalizedNativeStreamPayload): void {
    const { envelope, nativePayload } = normalized;
    const nextFingerprint = fingerprintEnvelope(envelope);
    const changed = nextFingerprint !== session.lastFingerprint;
    session.lastFingerprint = nextFingerprint;
    session.errorCount = envelope.ok ? 0 : session.errorCount + 1;
    session.unchangedCount = changed ? 0 : session.unchangedCount + 1;

    if (envelope.ok) {
      this.send(session, {
        sessionId: session.sessionId,
        tool: session.request.tool,
        kind: session.request.kind,
        type: 'data',
        source: 'native',
        payload: envelope,
        nativePayload,
      });
      return;
    }

    const errorMessage = envelope.error?.message ?? envelope.message;
    this.send(session, {
      sessionId: session.sessionId,
      tool: session.request.tool,
      kind: session.request.kind,
      type: 'error',
      source: 'native',
      payload: envelope,
      nativePayload,
      error: errorMessage,
      errorCode: envelope.error?.type,
      errorTitle: envelope.error?.title,
      remediation: envelope.error?.remediation,
      details: envelope.error?.details,
    });
  }

  private async tick(session: ManagedSession): Promise<void> {
    if (session.stopped || session.inFlight || session.nativeMode) {
      return;
    }
    if (session.sender.isDestroyed()) {
      this.disposeSession(session, 'exit');
      return;
    }

    session.inFlight = true;
    session.tickCount += 1;

    try {
      const payload = await this.dispatchCommand(this.toCommandRequest(session.request, session));
      const nextFingerprint = fingerprintEnvelope(payload);
      const changed = nextFingerprint !== session.lastFingerprint;

      session.lastFingerprint = nextFingerprint;
      session.errorCount = payload.ok ? 0 : session.errorCount + 1;
      session.unchangedCount = changed ? 0 : session.unchangedCount + 1;

      if (payload.ok) {
        if (this.shouldEmitData(session.request, session, payload, changed)) {
          this.send(session, {
            sessionId: session.sessionId,
            tool: session.request.tool,
            kind: session.request.kind,
            type: 'data',
            source: 'polling',
            payload,
            nativePayload: nativePayloadFromEnvelope(session.request, payload),
          });
          if (!changed && session.request.kind === 'status') {
            session.unchangedCount = 0;
          }
        }
      } else {
        const errorMessage = payload.error?.message ?? payload.message;
        this.send(session, {
          sessionId: session.sessionId,
          tool: session.request.tool,
          kind: session.request.kind,
          type: 'error',
          source: 'polling',
          payload,
          nativePayload: nativePayloadFromEnvelope(session.request, payload),
          error: errorMessage,
          errorCode: payload.error?.type,
          errorTitle: payload.error?.title,
          remediation: payload.error?.remediation,
          details: payload.error?.details,
        });

        if (payload.error?.type === 'missing_backend' || payload.error?.type === 'missing_dependencies') {
          this.disposeSession(session, 'exit', errorMessage);
          return;
        }
      }

      this.scheduleNext(session, this.computeNextDelay(session.request, session, payload, changed));
    } catch (error) {
      session.errorCount += 1;
      const message = error instanceof Error ? error.message : 'Unknown stream manager error.';
      const structured = classifyMessage(message);
      this.send(session, {
        sessionId: session.sessionId,
        tool: session.request.tool,
        kind: session.request.kind,
        type: 'error',
        source: 'polling',
        error: structured.message,
        errorCode: structured.type,
        errorTitle: structured.title,
        remediation: structured.remediation,
        details: structured.details,
      });
      const baseInterval = Math.max(1_000, session.request.intervalMs ?? this.defaultIntervalMs(session.request));
      this.scheduleNext(session, Math.min(baseInterval * Math.max(2, session.errorCount + 1), 15_000));
    } finally {
      session.inFlight = false;
    }
  }
}
