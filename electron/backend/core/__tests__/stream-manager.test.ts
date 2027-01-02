import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandEnvelope, CommandRequest } from '../ipc-contract.js';
import type { NormalizedNativeStreamPayload } from '../streams/base.js';

const mocks = vi.hoisted(() => ({
  spawn: vi.fn(),
  resolveAnonsurfNativeStream: vi.fn<(request: unknown) => Promise<{ command: string; args: string[] } | null>>(async () => null),
  normalizeAnonsurfNativeStreamPayload: vi.fn((payload: unknown) => payload as NormalizedNativeStreamPayload | null),
  resolveMultitorNativeStream: vi.fn<(request: unknown) => Promise<{ command: string; args: string[] } | null>>(async () => null),
  normalizeMultitorNativeStreamPayload: vi.fn((payload: unknown) => payload as NormalizedNativeStreamPayload | null),
}));

vi.mock('node:child_process', () => ({
  spawn: mocks.spawn,
}));

vi.mock('../../anonsurf/service.js', () => ({
  resolveAnonsurfNativeStream: mocks.resolveAnonsurfNativeStream,
  normalizeAnonsurfNativeStreamPayload: mocks.normalizeAnonsurfNativeStreamPayload,
}));

vi.mock('../../multitor/service.js', () => ({
  resolveMultitorNativeStream: mocks.resolveMultitorNativeStream,
  normalizeMultitorNativeStreamPayload: mocks.normalizeMultitorNativeStreamPayload,
}));

import { StreamManagerRegistry } from '../stream-manager.js';

function createEnvelope(request: CommandRequest): CommandEnvelope {
  const timestamp = new Date().toISOString();
  const data = request.tool === 'anonsurf' && request.action === 'logs'
    ? { event: 'logs_snapshot', timestamp, data: { files: {} } }
    : request.tool === 'multitor' && request.action === 'traffic'
      ? { event: 'traffic_snapshot', timestamp, rows: [] }
      : request.tool === 'multitor' && request.action === 'status'
        ? { event: 'status_snapshot', timestamp, instances: [], summary: {} }
        : { action: request.action };

  return {
    ok: true,
    tool: request.tool,
    action: request.action,
    timestamp,
    message: `${request.tool}:${request.action}`,
    warnings: [],
    data,
  };
}

function createSender(id: number) {
  return {
    id,
    send: vi.fn(),
    isDestroyed: vi.fn().mockReturnValue(false),
  };
}


async function flushAsyncWork() {
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function createChildProcessMock() {
  const child = new EventEmitter() as EventEmitter & {
    stdout: EventEmitter;
    stderr: EventEmitter;
    killed: boolean;
    kill: ReturnType<typeof vi.fn>;
  };
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.killed = false;
  child.kill = vi.fn(() => {
    child.killed = true;
    return true;
  });
  return child;
}

describe('StreamManagerRegistry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveAnonsurfNativeStream.mockResolvedValue(null);
    mocks.resolveMultitorNativeStream.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts supported polling streams and emits started/data events', async () => {
    const sender = createSender(101);
    const dispatchCommand = vi.fn(async (request: CommandRequest) => createEnvelope(request));
    const registry = new StreamManagerRegistry(dispatchCommand);

    const anonsurfSession = registry.start('session-a', sender as never, { tool: 'anonsurf', kind: 'logs' });
    const multitorSession = registry.start('session-b', sender as never, { tool: 'multitor', kind: 'traffic' });
    await flushAsyncWork();

    expect(anonsurfSession).toEqual({ sessionId: 'session-a' });
    expect(multitorSession).toEqual({ sessionId: 'session-b' });
    expect(dispatchCommand).toHaveBeenCalledWith(expect.objectContaining({ tool: 'anonsurf', action: 'logs' }));
    expect(dispatchCommand).toHaveBeenCalledWith(expect.objectContaining({ tool: 'multitor', action: 'traffic' }));

    expect(sender.send).toHaveBeenCalledWith(
      'privacy-suite:stream-event',
      expect.objectContaining({ sessionId: 'session-a', type: 'started', kind: 'logs', source: 'polling', nativePayload: expect.objectContaining({ event: 'stream_started', stream: 'logs' }) }),
    );
    expect(sender.send).toHaveBeenCalledWith(
      'privacy-suite:stream-event',
      expect.objectContaining({ sessionId: 'session-a', type: 'data', kind: 'logs', source: 'polling', nativePayload: expect.objectContaining({ event: 'logs_snapshot' }) }),
    );
    expect(sender.send).toHaveBeenCalledWith(
      'privacy-suite:stream-event',
      expect.objectContaining({ sessionId: 'session-b', type: 'data', kind: 'traffic', source: 'polling', nativePayload: expect.objectContaining({ event: 'traffic_snapshot' }) }),
    );

    registry.stopAll();
  });

  it('uses native subprocess streams when a native stream spec is available', async () => {
    const sender = createSender(77);
    const dispatchCommand = vi.fn(async (request: CommandRequest) => createEnvelope(request));
    const registry = new StreamManagerRegistry(dispatchCommand);
    const child = createChildProcessMock();
    mocks.spawn.mockReturnValue(child);
    mocks.resolveAnonsurfNativeStream.mockResolvedValue({
      command: 'python3',
      args: ['backends/anonsurf/anonsurf.py', '--json', 'status', '--json-stream'],
    });
    mocks.normalizeAnonsurfNativeStreamPayload.mockImplementation((payload: unknown) => {
      const parsed = payload as Record<string, unknown>;
      if (parsed.event !== 'status_snapshot') {
        return null;
      }
      return {
        envelope: {
          ok: true,
          tool: 'anonsurf',
          action: 'status',
          timestamp: '2026-04-06T00:00:00Z',
          message: 'native status',
          warnings: [],
          data: { summary: { active: true } },
        },
        nativePayload: {
          event: 'status_snapshot',
          timestamp: '2026-04-06T00:00:00Z',
          data: { summary: { active: true } },
        },
      } satisfies NormalizedNativeStreamPayload;
    });

    registry.start('session-native', sender as never, { tool: 'anonsurf', kind: 'status' });
    await flushAsyncWork();

    expect(dispatchCommand).not.toHaveBeenCalled();
    expect(mocks.spawn).toHaveBeenCalledWith(
      'python3',
      ['backends/anonsurf/anonsurf.py', '--json', 'status', '--json-stream'],
      expect.objectContaining({ stdio: ['ignore', 'pipe', 'pipe'] }),
    );

    child.stdout.emit('data', Buffer.from('{"event":"status_snapshot"}\n', 'utf8'));
    await flushAsyncWork();

    expect(sender.send).toHaveBeenCalledWith(
      'privacy-suite:stream-event',
      expect.objectContaining({
        sessionId: 'session-native',
        type: 'data',
        kind: 'status',
        source: 'native',
        payload: expect.objectContaining({ action: 'status', message: 'native status' }),
        nativePayload: expect.objectContaining({ event: 'status_snapshot' }),
      }),
    );

    registry.stopAll();
  });

  it('stops sessions for a specific webContents and returns false for missing sessions', async () => {
    const senderA = createSender(1);
    const senderB = createSender(2);
    const dispatchCommand = vi.fn(async (request: CommandRequest) => createEnvelope(request));
    const registry = new StreamManagerRegistry(dispatchCommand);

    registry.start('session-a', senderA as never, { tool: 'anonsurf', kind: 'status' });
    registry.start('session-b', senderB as never, { tool: 'multitor', kind: 'logs' });
    await flushAsyncWork();

    registry.stopForContents(senderA as never);

    expect(senderA.send).toHaveBeenCalledWith(
      'privacy-suite:stream-event',
      expect.objectContaining({ sessionId: 'session-a', type: 'exit' }),
    );
    expect(senderB.send).not.toHaveBeenCalledWith(
      'privacy-suite:stream-event',
      expect.objectContaining({ sessionId: 'session-b', type: 'exit' }),
    );
    expect(registry.stop('missing-session')).toEqual({ ok: false });

    registry.stopAll();
  });

  it('throws for unsupported stream kinds', () => {
    const registry = new StreamManagerRegistry(vi.fn(async (request: CommandRequest) => createEnvelope(request)));
    const sender = createSender(9);

    expect(() => {
      registry.start('session-x', sender as never, { tool: 'anonsurf', kind: 'traffic' } as never);
    }).toThrow('No stream manager registered for anonsurf:traffic');
  });

  it('does not emit started or poll if stopped while createNativeStreamSpec is pending (BUG-01)', async () => {
    let resolveSpec!: (value: { command: string; args: string[] } | null) => void;
    mocks.resolveAnonsurfNativeStream.mockImplementation(
      () => new Promise((resolve) => {
        resolveSpec = resolve;
      }),
    );

    const sender = createSender(55);
    const dispatchCommand = vi.fn(async (request: CommandRequest) => createEnvelope(request));
    const registry = new StreamManagerRegistry(dispatchCommand);

    registry.start('session-race', sender as never, { tool: 'anonsurf', kind: 'status' });
    registry.stop('session-race');
    resolveSpec(null);
    await flushAsyncWork();

    expect(dispatchCommand).not.toHaveBeenCalled();
    expect(mocks.spawn).not.toHaveBeenCalled();
    expect(sender.send).not.toHaveBeenCalledWith(
      'privacy-suite:stream-event',
      expect.objectContaining({ sessionId: 'session-race', type: 'started' }),
    );
  });
});
