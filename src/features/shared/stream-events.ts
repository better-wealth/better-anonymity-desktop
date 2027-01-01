import type {
  NativeLogLinePayload,
  NativeLogsSnapshotPayload,
  NativeStatusSnapshotPayload,
  NativeStreamPayload,
  NativeTrafficSnapshotPayload,
  StreamEvent,
} from '../../../electron/backend/core/ipc-contract';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function getNativeStreamPayload<TEvent extends NativeStreamPayload['event']>(
  event: StreamEvent,
  expectedEvent: TEvent,
): Extract<NativeStreamPayload, { event: TEvent }> | null {
  const payload = event.nativePayload;
  if (!payload || payload.event !== expectedEvent) {
    return null;
  }
  return payload as Extract<NativeStreamPayload, { event: TEvent }>;
}

export function getStatusSnapshotPayload(event: StreamEvent): NativeStatusSnapshotPayload | null {
  return getNativeStreamPayload(event, 'status_snapshot');
}

export function getStatusSnapshotData<T>(event: StreamEvent): T | null {
  const payload = getStatusSnapshotPayload(event);
  if (!payload) {
    return null;
  }

  const nested = asRecord(payload.data);
  if (nested) {
    return nested as T;
  }

  return payload as unknown as T;
}

export function getLogsSnapshotPayload(event: StreamEvent): NativeLogsSnapshotPayload | null {
  return getNativeStreamPayload(event, 'logs_snapshot');
}

export function getLogsSnapshotData<T>(event: StreamEvent): T | null {
  const payload = getLogsSnapshotPayload(event);
  return payload ? (payload.data as T) : null;
}

export function getTrafficSnapshotPayload(event: StreamEvent): NativeTrafficSnapshotPayload | null {
  return getNativeStreamPayload(event, 'traffic_snapshot');
}

export function getLogLinePayload(event: StreamEvent): NativeLogLinePayload | null {
  return getNativeStreamPayload(event, 'log_line');
}

export function describeNativeStreamEvent(event: StreamEvent): string | null {
  if (event.error) {
    return event.error;
  }

  const started = getNativeStreamPayload(event, 'stream_started');
  if (started) {
    return `${event.tool} ${started.stream} stream started (${event.source}).`;
  }

  const status = getStatusSnapshotPayload(event);
  if (status) {
    return status.message ?? event.payload?.message ?? 'Status snapshot received.';
  }

  const logs = getLogsSnapshotPayload(event);
  if (logs) {
    const files = asRecord(logs.data?.files);
    if (files) {
      return `Logs snapshot received from ${Object.keys(files).length} source(s).`;
    }
    return event.payload?.message ?? 'Logs snapshot received.';
  }

  const traffic = getTrafficSnapshotPayload(event);
  if (traffic) {
    return `${traffic.rows.length} traffic row(s) received.`;
  }

  const logLine = getLogLinePayload(event);
  if (logLine) {
    const prefix = logLine.instance ? `${logLine.instance} ${logLine.source}` : logLine.source;
    return `${prefix}: ${logLine.line}`;
  }

  return event.payload?.message ?? null;
}
