import { describe, expect, it } from 'vitest';
import type { CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import {
  getCommandDataRecord,
  getCommandErrorMessage,
  getCommandEventPayload,
  getCommandPayload,
  getCommandStderr,
  getCommandStdout,
  getCommandText,
} from '../command-results';

function makeEnvelope(overrides: Partial<CommandEnvelope>): CommandEnvelope {
  return {
    ok: true,
    tool: 'anonsurf',
    action: 'status',
    timestamp: '2026-04-06T00:00:00.000Z',
    message: 'ok',
    warnings: [],
    ...overrides,
  } as CommandEnvelope;
}

describe('command-results helpers', () => {
  it('returns typed payload data', () => {
    const envelope = makeEnvelope({ data: { summary: { active: true } } });
    expect(getCommandPayload<{ summary: { active: boolean } }>(envelope)).toEqual({ summary: { active: true } });
    expect(getCommandDataRecord(envelope)).toEqual({ summary: { active: true } });
  });

  it('returns typed event payloads', () => {
    const envelope = makeEnvelope({
      tool: 'multitor',
      action: 'status',
      data: {
        event: 'status_snapshot',
        instances: [{ name: 'tor1' }],
      },
    });

    expect(getCommandEventPayload<{ event: 'status_snapshot'; instances: Array<{ name: string }> }>(envelope, 'status_snapshot'))
      .toMatchObject({ instances: [{ name: 'tor1' }] });
    expect(getCommandEventPayload<{ event: 'verify_results' }>(envelope, 'verify_results')).toBeNull();
  });

  it('prefers stdout then stderr then pretty-printed payload text', () => {
    const stdoutEnvelope = makeEnvelope({ data: { stdout: 'hello', stderr: 'warn' } });
    const stderrEnvelope = makeEnvelope({ data: { stderr: 'problem' } });
    const jsonEnvelope = makeEnvelope({ data: { alpha: 1 } });

    expect(getCommandStdout(stdoutEnvelope)).toBe('hello');
    expect(getCommandStderr(stdoutEnvelope)).toBe('warn');
    expect(getCommandText(stdoutEnvelope)).toBe('hello');
    expect(getCommandText(stderrEnvelope)).toBe('problem');
    expect(getCommandText(jsonEnvelope)).toContain('"alpha": 1');
  });

  it('returns structured error messages with a fallback', () => {
    const envelope = makeEnvelope({
      ok: false,
      message: 'fallback message',
      error: {
        type: 'command_failed',
        title: 'Command failed',
        message: 'precise error',
        remediation: [],
      },
    });

    expect(getCommandErrorMessage(envelope)).toBe('precise error');
    expect(getCommandErrorMessage(null)).toBe('Backend command failed.');
  });
});
