import type { AnonsurfAction, AnonsurfCommandRequest, CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import { runAnonsurfCommand } from '../../shared/bridge.js';
export function runAnonsurf(action: AnonsurfAction, options: Record<string, unknown> = {}): Promise<CommandEnvelope> {
  return runAnonsurfCommand(action, options as Omit<AnonsurfCommandRequest, 'tool' | 'action'>);
}

export type ExecuteAnonsurfCommand = (
  label: string,
  action: () => Promise<CommandEnvelope>,
  onSuccess?: (result: CommandEnvelope) => Promise<void> | void,
) => Promise<CommandEnvelope | undefined>;
