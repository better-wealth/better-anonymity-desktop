import type { WebContents } from 'electron';
import type { StreamRequest } from './ipc-contract.js';
import { AnonsurfStreamManager } from './streams/anonsurf.js';
import { BaseStreamManager, type DispatchCommand } from './streams/base.js';
import { MultitorStreamManager } from './streams/multitor.js';

export class StreamManagerRegistry {
  private readonly managers: BaseStreamManager[];

  constructor(dispatchCommand: DispatchCommand) {
    this.managers = [
      new AnonsurfStreamManager(dispatchCommand),
      new MultitorStreamManager(dispatchCommand),
    ];
  }

  start(sessionId: string, sender: WebContents, request: StreamRequest): { sessionId: string } {
    const manager = this.managers.find((candidate) => candidate.supports(request));
    if (!manager) {
      throw new Error(`No stream manager registered for ${request.tool}:${request.kind}`);
    }
    return manager.start(sessionId, sender, request);
  }

  stop(sessionId: string): { ok: boolean } {
    for (const manager of this.managers) {
      const result = manager.stop(sessionId);
      if (result.ok) {
        return result;
      }
    }
    return { ok: false };
  }

  stopForContents(webContents: WebContents): void {
    for (const manager of this.managers) {
      manager.stopForContents(webContents);
    }
  }

  stopAll(): void {
    for (const manager of this.managers) {
      manager.stopAll();
    }
  }
}
