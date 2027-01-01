import type { CommandEnvelope, CommandRequest, StreamRequest } from '../ipc-contract.js';
import { normalizeAnonsurfNativeStreamPayload, resolveAnonsurfNativeStream } from '../../anonsurf/service.js';
import { BaseStreamManager, type DispatchCommand, type ManagedSession, type NativeStreamSpec, type NormalizedNativeStreamPayload } from './base.js';

export class AnonsurfStreamManager extends BaseStreamManager {
  constructor(dispatchCommand: DispatchCommand) {
    super('anonsurf', dispatchCommand);
  }

  supports(request: StreamRequest): boolean {
    return request.tool === 'anonsurf' && (request.kind === 'status' || request.kind === 'logs');
  }

  protected defaultIntervalMs(request: StreamRequest): number {
    return request.kind === 'logs' ? 4_000 : 5_000;
  }

  protected async createNativeStreamSpec(request: StreamRequest): Promise<NativeStreamSpec | null> {
    if (request.tool !== 'anonsurf') {
      return null;
    }
    return resolveAnonsurfNativeStream(request);
  }

  protected parseNativePayload(request: StreamRequest, _session: ManagedSession, payload: unknown): NormalizedNativeStreamPayload | null {
    if (request.tool !== 'anonsurf') {
      return null;
    }
    return normalizeAnonsurfNativeStreamPayload(payload, request);
  }

  protected toCommandRequest(request: StreamRequest): CommandRequest {
    return {
      tool: 'anonsurf',
      action: request.kind === 'logs' ? 'logs' : 'status',
      args: request.kind === 'logs' ? request.args ?? ['--lines', '120'] : request.args,
      profile: request.profile,
      privileged: request.privileged,
      engine: 'python',
      timeoutMs: Math.max(2_500, request.intervalMs ?? this.defaultIntervalMs(request)),
    };
  }

  protected shouldEmitData(request: StreamRequest, session: ManagedSession, payload: Awaited<ReturnType<DispatchCommand>>, changed: boolean): boolean {
    if (request.kind === 'logs') {
      return payload.ok;
    }
    return super.shouldEmitData(request, session, payload, changed);
  }
}
