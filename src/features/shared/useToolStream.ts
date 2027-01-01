import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StreamEvent, StreamRequest } from '../../../electron/backend/core/ipc-contract.js';
import type { BackendIssue } from './backend-issues';
import { issueFromMessage, issueFromStreamEvent } from './backend-issues';
import { hasPrivacySuiteBridge, onStreamEvent, PRELOAD_UNAVAILABLE_MESSAGE, startStream, stopStream } from './bridge.js';

interface UseToolStreamOptions {
  enabled?: boolean;
  onData?: (event: StreamEvent) => void;
  onStarted?: (event: StreamEvent) => void;
  onError?: (issue: BackendIssue, event: StreamEvent) => void;
  onExit?: (event: StreamEvent) => void;
}

interface UseToolStreamResult {
  sessionId: string | null;
  streaming: boolean;
  lastError: string;
  lastIssue: BackendIssue | null;
  stop: () => Promise<void>;
}

export function useToolStream(
  request: StreamRequest | null,
  options: UseToolStreamOptions = {},
): UseToolStreamResult {
  const enabled = options.enabled ?? true;
  const callbacksRef = useRef(options);
  const sessionIdRef = useRef<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [lastError, setLastError] = useState('');
  const [lastIssue, setLastIssue] = useState<BackendIssue | null>(null);

  callbacksRef.current = options;

  const requestKey = useMemo(() => (request ? JSON.stringify(request) : ''), [request]);

  const stop = useCallback(async () => {
    const currentSessionId = sessionIdRef.current;
    if (!currentSessionId) {
      return;
    }
    sessionIdRef.current = null;
    setSessionId(null);
    setStreaming(false);
    await stopStream(currentSessionId);
  }, []);

  useEffect(() => {
    if (!hasPrivacySuiteBridge()) {
      return undefined;
    }

    return onStreamEvent((event) => {
      if (!event.sessionId || event.sessionId !== sessionIdRef.current) {
        return;
      }

      if (event.type === 'started') {
        setStreaming(true);
        setLastError('');
        setLastIssue(null);
        callbacksRef.current.onStarted?.(event);
        return;
      }

      if (event.type === 'data') {
        setStreaming(true);
        setLastError('');
        setLastIssue(null);
        callbacksRef.current.onData?.(event);
        return;
      }

      if (event.type === 'error') {
        setStreaming(true);
        const issue = issueFromStreamEvent(event) ?? issueFromMessage(event.error ?? event.payload?.message ?? 'Stream manager error.');
        setLastError(issue?.message ?? 'Stream manager error.');
        setLastIssue(issue);
        if (issue) {
          callbacksRef.current.onError?.(issue, event);
        }
        return;
      }

      if (event.type === 'exit') {
        setStreaming(false);
        callbacksRef.current.onExit?.(event);
      }
    });
  }, []);

  useEffect(() => {
    if (!enabled || !request) {
      void stop();
      return;
    }

    if (!hasPrivacySuiteBridge()) {
      const issue = issueFromMessage(PRELOAD_UNAVAILABLE_MESSAGE, 'preload_unavailable');
      setStreaming(false);
      setLastError(issue?.message ?? PRELOAD_UNAVAILABLE_MESSAGE);
      setLastIssue(issue);
      return;
    }

    let cancelled = false;
    let startedSessionId: string | null = null;

    void (async () => {
      await stop();
      try {
        const response = await startStream(request);
        if (cancelled) {
          await stopStream(response.sessionId);
          return;
        }
        startedSessionId = response.sessionId;
        sessionIdRef.current = response.sessionId;
        setSessionId(response.sessionId);
        setLastError('');
        setLastIssue(null);
      } catch (error) {
        const issue = issueFromMessage(error instanceof Error ? error.message : 'Failed to start stream.');
        setLastError(issue?.message ?? 'Failed to start stream.');
        setLastIssue(issue);
      }
    })();

    return () => {
      cancelled = true;
      const currentSessionId = startedSessionId ?? sessionIdRef.current;
      if (currentSessionId) {
        if (sessionIdRef.current === currentSessionId) {
          sessionIdRef.current = null;
          setSessionId(null);
          setStreaming(false);
        }
        void stopStream(currentSessionId);
      }
    };
  }, [enabled, requestKey, stop]);

  return {
    sessionId,
    streaming,
    lastError,
    lastIssue,
    stop,
  };
}
