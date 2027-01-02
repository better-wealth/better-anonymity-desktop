import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow } from 'electron';
import { createMainWindow } from './app/window.js';
import { registerAppSecurity } from './app/security.js';
import { getAnonsurfBackendInfo, runAnonsurfCommand } from './backend/anonsurf/service.js';
import type { AppInfo, CommandEnvelope, CommandRequest } from './backend/core/ipc-contract.js';
import { StreamManagerRegistry } from './backend/core/stream-manager.js';
import { validateCommandRequest } from './backend/core/command-validation.js';
import { getMultitorBackendInfo, runMultitorCommand } from './backend/multitor/service.js';
import { registerCommandIpcHandlers } from './ipc/commands.js';
import { registerFileIpcHandlers } from './ipc/files.js';
import { registerHelperIpcHandlers } from './ipc/helpers.js';
import { registerNetworkIpcHandlers } from './ipc/network.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function buildAppInfo(): Promise<AppInfo> {
  return {
    appName: app.getName(),
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    platform: process.platform,
    backends: {
      anonsurf: await getAnonsurfBackendInfo(),
      multitor: await getMultitorBackendInfo(),
    },
  };
}

async function dispatchCommand(request: CommandRequest): Promise<CommandEnvelope> {
  const validationError = validateCommandRequest(request);
  if (validationError) {
    return {
      ok: false,
      tool: request.tool,
      action: request.action,
      timestamp: new Date().toISOString(),
      message: validationError.message,
      warnings: [],
      error: validationError,
    };
  }

  if (request.tool === 'anonsurf') {
    return runAnonsurfCommand(request);
  }
  return runMultitorCommand(request);
}

const streamManagers = new StreamManagerRegistry(dispatchCommand);

function nextSessionId(): string {
  return `stream-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function registerIpcHandlers(): void {
  registerCommandIpcHandlers({ buildAppInfo, dispatchCommand, nextSessionId, streamManagers });
  registerFileIpcHandlers();
  registerHelperIpcHandlers({ dispatchCommand });
  registerNetworkIpcHandlers();
}

app.whenReady().then(() => {
  registerAppSecurity();
  registerIpcHandlers();
  createMainWindow({
    baseDir: __dirname,
    devServerUrl: process.env.VITE_DEV_SERVER_URL,
    onClosed: (webContents) => {
      streamManagers.stopForContents(webContents);
    },
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow({
        baseDir: __dirname,
        devServerUrl: process.env.VITE_DEV_SERVER_URL,
        onClosed: (webContents) => {
          streamManagers.stopForContents(webContents);
        },
      });
    }
  });
});

app.on('before-quit', () => {
  streamManagers.stopAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
