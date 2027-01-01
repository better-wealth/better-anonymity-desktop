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
