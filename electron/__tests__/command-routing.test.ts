import { beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, handleMock } = vi.hoisted(() => {
  const registeredHandlers = new Map<string, (...args: unknown[]) => unknown>();
  return {
    handlers: registeredHandlers,
    handleMock: vi.fn((channel: string, handler: (...args: unknown[]) => unknown) => {
      registeredHandlers.set(channel, handler);
    }),
  };
});

vi.mock('electron', () => ({
  ipcMain: {
    handle: handleMock,
  },
}));

import { registerCommandIpcHandlers } from '../ipc/commands.js';
import { registerHelperIpcHandlers } from '../ipc/helpers.js';

vi.mock('../backend/anonsurf/service.js', () => ({
  getAnonsurfBackendInfo: vi.fn().mockResolvedValue({
    tool: 'anonsurf',
    available: true,
    status: 'ready',
    paths: { primary: '/tmp/anonsurf.py', alternates: [] },
  }),
}));

describe('registerCommandIpcHandlers', () => {
  beforeEach(() => {
    handlers.clear();
    handleMock.mockClear();
  });

  it('registers the expected IPC channels', () => {
    registerCommandIpcHandlers({
      buildAppInfo: vi.fn(),
      dispatchCommand: vi.fn(),
      nextSessionId: vi.fn(),
      streamManagers: { start: vi.fn(), stop: vi.fn() } as never,
    });

    expect(handleMock).toHaveBeenCalledTimes(4);
    expect([...handlers.keys()]).toEqual([
      'privacy-suite:get-app-info',
      'privacy-suite:run-command',
      'privacy-suite:start-stream',
      'privacy-suite:stop-stream',
    ]);
  });

  it('routes handlers to the provided collaborators', async () => {
    const buildAppInfo = vi.fn().mockResolvedValue({ appName: 'suite' });
    const dispatchCommand = vi.fn().mockResolvedValue({ ok: true, action: 'status' });
    const nextSessionId = vi.fn().mockReturnValue('stream-123');
    const streamManagers = {
      start: vi.fn().mockReturnValue({ sessionId: 'stream-123' }),
      stop: vi.fn().mockReturnValue({ ok: true }),
    };

    registerCommandIpcHandlers({
      buildAppInfo,
      dispatchCommand,
      nextSessionId,
      streamManagers: streamManagers as never,
    });

    const fakeSender = { id: 7 };
    const fakeEvent = { sender: fakeSender };
    const request = { tool: 'anonsurf', action: 'status' };
    const streamRequest = { tool: 'multitor', kind: 'traffic' };

    await expect(handlers.get('privacy-suite:get-app-info')?.()).resolves.toEqual({ appName: 'suite' });
    await expect(handlers.get('privacy-suite:run-command')?.(fakeEvent, request)).resolves.toEqual({ ok: true, action: 'status' });
    await expect(handlers.get('privacy-suite:start-stream')?.(fakeEvent, streamRequest)).resolves.toEqual({ sessionId: 'stream-123' });
    await expect(handlers.get('privacy-suite:stop-stream')?.(fakeEvent, 'stream-123')).resolves.toEqual({ ok: true });

    expect(buildAppInfo).toHaveBeenCalledTimes(1);
    expect(dispatchCommand).toHaveBeenCalledWith(request);
    expect(nextSessionId).toHaveBeenCalledTimes(1);
    expect(streamManagers.start).toHaveBeenCalledWith('stream-123', fakeSender, streamRequest);
    expect(streamManagers.stop).toHaveBeenCalledWith('stream-123');
  });
});

describe('registerHelperIpcHandlers', () => {
  beforeEach(() => {
    handlers.clear();
    handleMock.mockClear();
  });

  it('routes all 6 helper IPC channels through dispatchCommand', async () => {
    const dispatchCommand = vi.fn().mockResolvedValue({ ok: true, tool: 'anonsurf', action: 'mock', timestamp: '', message: 'ok', warnings: [] });
    registerHelperIpcHandlers({ dispatchCommand });

    expect([...handlers.keys()]).toEqual([
      'privacy-suite:validate-anonsurf-config',
      'privacy-suite:save-anonsurf-config',
      'privacy-suite:import-anonsurf-bridges',
      'privacy-suite:check-anonsurf-installation',
      'privacy-suite:verify-anonsurf-workflow',
      'privacy-suite:apply-anonsurf-pf',
    ]);

    await handlers.get('privacy-suite:validate-anonsurf-config')?.({}, { profile: 'default', content: '[anonsurf]' });
    await handlers.get('privacy-suite:save-anonsurf-config')?.({}, { profile: 'default', content: '[anonsurf]' });
    await handlers.get('privacy-suite:import-anonsurf-bridges')?.({}, { profile: 'default', lines: 'obfs4 1.2.3.4:443' });
    await handlers.get('privacy-suite:check-anonsurf-installation')?.({}, { profile: 'default' });
    await handlers.get('privacy-suite:verify-anonsurf-workflow')?.({}, { profile: 'default' });
    await handlers.get('privacy-suite:apply-anonsurf-pf')?.({}, { profile: 'default', content: 'block all' });

    const actions = dispatchCommand.mock.calls.map(([req]) => req.action);
    expect(actions).toEqual([
      'config-validate',
      'config-save',
      'import-bridges',
      'deps',
      'config',
      'verify',
      'pfcheck',
      'status',
      'pf-apply',
      'pfcheck',
    ]);
  });
});
