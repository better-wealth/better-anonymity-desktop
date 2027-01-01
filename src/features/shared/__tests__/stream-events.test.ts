import { describe, expect, it } from 'vitest';
import type { StreamEvent } from '../../../../electron/backend/core/ipc-contract';
import {
  describeNativeStreamEvent,
  getLogsSnapshotData,
  getLogLinePayload,
  getNativeStreamPayload,
  getStatusSnapshotData,
  getTrafficSnapshotPayload,
} from '../stream-events';

function makeEvent(overrides: Partial<StreamEvent>): StreamEvent {
  return {
    sessionId: 'session-1',
    tool: 'anonsurf',
    kind: 'status',
    type: 'data',
    source: 'native',
    ...overrides,
  } as StreamEvent;
}

describe('stream-events helpers', () => {
  it('reads nested status snapshot data', () => {
    const snapshot = getStatusSnapshotData<{ summary: { active: boolean } }>(makeEvent({
      nativePayload: {
        event: 'status_snapshot',
        timestamp: '2026-04-06T00:00:00.000Z',
        data: {
          summary: { active: true },
        },
      },
    }));

    expect(snapshot).toEqual({ summary: { active: true } });
  });

  it('reads top-level multitor status snapshots without envelope fallback parsing', () => {
    const snapshot = getStatusSnapshotData<{ instances: Array<{ name: string }> }>(makeEvent({
      tool: 'multitor',
      kind: 'status',
      nativePayload: {
        event: 'status_snapshot',
        timestamp: '2026-04-06T00:00:00.000Z',
        summary: { instanceCount: 1 },
        instances: [{ name: 'tor1' }],
        policy: null,
      },
    }));

    expect(snapshot).toMatchObject({ instances: [{ name: 'tor1' }] });
  });

  it('reads logs and traffic native payloads', () => {
    const logs = getLogsSnapshotData<{ files: { tor_log: { exists: boolean } } }>(makeEvent({
      kind: 'logs',
      nativePayload: {
        event: 'logs_snapshot',
        timestamp: '2026-04-06T00:00:00.000Z',
        data: { files: { tor_log: { exists: true } } },
      },
    }));
    const traffic = getTrafficSnapshotPayload(makeEvent({
      tool: 'multitor',
      kind: 'traffic',
      nativePayload: {
        event: 'traffic_snapshot',
        timestamp: '2026-04-06T00:00:00.000Z',
        rows: [{ instance: 'tor1', rx: 12 }],
      },
    }));

    expect(logs).toEqual({ files: { tor_log: { exists: true } } });
    expect(traffic?.rows).toHaveLength(1);
  });

  it('describes native stream events for diagnostics', () => {
    const started = describeNativeStreamEvent(makeEvent({
      type: 'started',
      nativePayload: {
        event: 'stream_started',
        stream: 'status',
        profile: 'default',
      },
    }));
    const logLine = getLogLinePayload(makeEvent({
      tool: 'multitor',
      kind: 'logs',
      nativePayload: {
        event: 'log_line',
        timestamp: '2026-04-06T00:00:00.000Z',
        instance: 'tor1',
        source: 'stdout',
        path: '/tmp/tor1.log',
        line: 'Bootstrapped 100%',
      },
    }));
    const describedLogLine = describeNativeStreamEvent(makeEvent({
      tool: 'multitor',
      kind: 'logs',
      nativePayload: logLine!,
    }));

    expect(started).toContain('stream started');
    expect(describedLogLine).toContain('Bootstrapped 100%');
  });

  it('returns null for mismatched native payload lookups', () => {
    const payload = getNativeStreamPayload(makeEvent({
      nativePayload: {
        event: 'logs_snapshot',
        timestamp: '2026-04-06T00:00:00.000Z',
        data: {},
      },
    }), 'status_snapshot');

    expect(payload).toBeNull();
  });
});
