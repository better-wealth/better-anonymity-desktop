import type { CommandEnvelope, CommandRequest, StreamRequest } from '../ipc-contract.js';
import { normalizeMultitorNativeStreamPayload, resolveMultitorNativeStream } from '../../multitor/service.js';
import { BaseStreamManager, type DispatchCommand, type ManagedSession, type NativeStreamSpec, type NormalizedNativeStreamPayload } from './base.js';

export class MultitorStreamManager extends BaseStreamManager {
  constructor(dispatchCommand: DispatchCommand) {
    super('multitor', dispatchCommand);
  }

  supports(request: StreamRequest): boolean {
    return request.tool === 'multitor' && (request.kind === 'status' || request.kind === 'logs' || request.kind === 'traffic');
  }

  protected defaultIntervalMs(request: StreamRequest): number {
    if (request.kind === 'traffic') {
      return 1_500;
    }
    if (request.kind === 'logs') {
      return 5_000;
    }
    return 8_000;
  }

  protected async createNativeStreamSpec(request: StreamRequest): Promise<NativeStreamSpec | null> {
    if (request.tool !== 'multitor') {
      return null;
    }
    return resolveMultitorNativeStream(request);
  }

  protected parseNativePayload(request: StreamRequest, _session: ManagedSession, payload: unknown): NormalizedNativeStreamPayload | null {
    if (request.tool !== 'multitor') {
      return null;
    }
    return normalizeMultitorNativeStreamPayload(payload, request);
  }

  protected toCommandRequest(request: StreamRequest): CommandRequest {
    const action = request.kind === 'traffic' ? 'traffic' : request.kind === 'logs' ? 'logs' : 'status';
    return {
      tool: 'multitor',
      action,
      args: request.args,
      privileged: request.privileged,
      engine: 'python',
      timeoutMs: Math.max(2_500, request.intervalMs ?? this.defaultIntervalMs(request)),
    };
  }

  protected shouldEmitData(request: StreamRequest, session: ManagedSession, payload: Awaited<ReturnType<DispatchCommand>>, changed: boolean): boolean {
    if (request.kind === 'logs' || request.kind === 'traffic') {
      return payload.ok;
    }
    return changed || session.tickCount <= 1 || session.unchangedCount >= 3;
  }
}
