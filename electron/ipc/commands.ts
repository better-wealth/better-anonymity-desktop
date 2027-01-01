import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import { validateStreamRequest } from '../backend/core/command-validation.js';
import type { AppInfo, CommandEnvelope, CommandRequest, StreamRequest } from '../backend/core/ipc-contract.js';
import { StreamManagerRegistry } from '../backend/core/stream-manager.js';

interface RegisterCommandIpcHandlersOptions {
  buildAppInfo: () => Promise<AppInfo>;
  dispatchCommand: (request: CommandRequest) => Promise<CommandEnvelope>;
  nextSessionId: () => string;
  streamManagers: StreamManagerRegistry;
}

export function registerCommandIpcHandlers(options: RegisterCommandIpcHandlersOptions): void {
  const { buildAppInfo, dispatchCommand, nextSessionId, streamManagers } = options;

  ipcMain.handle('privacy-suite:get-app-info', async () => buildAppInfo());
  ipcMain.handle('privacy-suite:run-command', async (_event, request: CommandRequest) => dispatchCommand(request));
  ipcMain.handle('privacy-suite:start-stream', async (event: IpcMainInvokeEvent, request: StreamRequest) => {
    const validationError = validateStreamRequest(request);
    if (validationError) {
      throw new Error(validationError.message);
    }
    const sessionId = nextSessionId();
    return streamManagers.start(sessionId, event.sender, request);
  });
  ipcMain.handle('privacy-suite:stop-stream', async (_event, sessionId: string) => streamManagers.stop(sessionId));
}
