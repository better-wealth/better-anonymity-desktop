import path from 'node:path';
import type { WebContents } from 'electron';
import { BrowserWindow } from 'electron';

export interface CreateMainWindowOptions {
  baseDir: string;
  devServerUrl?: string;
  onClosed?: (webContents: WebContents) => void;
}

export function createMainWindow(options: CreateMainWindowOptions): BrowserWindow {
  const { baseDir, devServerUrl, onClosed } = options;

  const win = new BrowserWindow({
    width: 1500,
    height: 980,
    minWidth: 1220,
    minHeight: 760,
    backgroundColor: '#09111c',
    title: 'macOS Privacy Suite',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(baseDir, 'preload.cjs'),
    },
  });

  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (event, url) => {
    const allowed = devServerUrl ? url.startsWith(devServerUrl) : url.startsWith('file://');
    if (!allowed) {
      event.preventDefault();
    }
  });

  if (devServerUrl) {
    void win.loadURL(devServerUrl);
    wc.openDevTools({ mode: 'detach' });
  } else {
    void win.loadFile(path.join(baseDir, '..', 'dist', 'index.html'));
  }

  win.on('closed', () => {
    onClosed?.(wc);
  });

  return win;
}
