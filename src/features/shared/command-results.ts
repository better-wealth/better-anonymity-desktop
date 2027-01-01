import type { CommandEnvelope } from '../../../electron/backend/core/ipc-contract';
import { prettyJson } from './encoding';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function getCommandPayload<T>(envelope?: CommandEnvelope | null): T | null {
  return (envelope?.data as T | undefined) ?? null;
}

export function getCommandDataRecord(envelope?: CommandEnvelope | null): Record<string, unknown> | null {
  return asRecord(envelope?.data);
}

export function getCommandEventPayload<T extends { event: string }>(
  envelope: CommandEnvelope | null | undefined,
  expectedEvent: T['event'],
): T | null {
  const payload = getCommandDataRecord(envelope);
  return payload?.event === expectedEvent ? (payload as unknown as T) : null;
}

export function getCommandStdout(envelope?: CommandEnvelope | null): string | null {
  const payload = getCommandDataRecord(envelope);
  return typeof payload?.stdout === 'string' ? payload.stdout : null;
}

export function getCommandStderr(envelope?: CommandEnvelope | null): string | null {
  const payload = getCommandDataRecord(envelope);
  return typeof payload?.stderr === 'string' ? payload.stderr : null;
}

export function getCommandErrorMessage(envelope?: CommandEnvelope | null): string {
  return envelope?.error?.message ?? envelope?.message ?? 'Backend command failed.';
}

export function getCommandText(envelope?: CommandEnvelope | null, fallback = ''): string {
  const stdout = getCommandStdout(envelope);
  if (stdout && stdout.trim()) {
    return stdout;
  }

  const stderr = getCommandStderr(envelope);
  if (stderr && stderr.trim()) {
    return stderr;
  }

  const payload = getCommandDataRecord(envelope);
  if (payload) {
    return prettyJson(payload);
  }

  return envelope?.message ?? fallback;
}
