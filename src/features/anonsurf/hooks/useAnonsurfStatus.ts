import { useCallback, useEffect, useMemo, useReducer } from 'react';
import type { BackendIssue } from '../../shared/backend-issues';
import { issueFromEnvelope } from '../../shared/backend-issues';
import { getLogsSnapshotData, getStatusSnapshotData } from '../../shared/stream-events';
import { getCommandErrorMessage, getCommandPayload } from '../../shared/command-results';
import { useToolStream } from '../../shared/useToolStream';
import { verifyAnonsurfWorkflow } from '../../shared/bridge.js';
import { getVerifyWorkflowSummary } from '../../shared/helper-results';
import type { LogsData, PfCheckData, StatusData, VerifyData } from '../types';
import { runAnonsurf, type ExecuteAnonsurfCommand } from './utils';
import { anonsurfStatusReducer, createInitialAnonsurfStatusState } from '../state/status';


export interface UseAnonsurfStatusOptions {
  selectedProfile: string;
  forceStart: boolean;
  appendActivity: (message: string) => void;
  execute: ExecuteAnonsurfCommand;
  setBusyAction: (value: string) => void;
  setBackendIssue: (issue: BackendIssue | null) => void;
}

export function useAnonsurfStatus(options: UseAnonsurfStatusOptions) {
  const [state, dispatch] = useReducer(anonsurfStatusReducer, undefined, createInitialAnonsurfStatusState);
  const { appendActivity, execute, forceStart, selectedProfile, setBackendIssue, setBusyAction } = options;
  const { logs, pfcheck, status, verifyData } = state;

  const setStatus = useCallback((value: StatusData | null) => {
    dispatch({ type: 'setStatus', value });
  }, []);
  const setLogs = useCallback((value: LogsData | null) => {
    dispatch({ type: 'setLogs', value });
  }, []);
  const setVerifyData = useCallback((value: VerifyData | null) => {
    dispatch({ type: 'setVerifyData', value });
  }, []);
  const setPfcheck = useCallback((value: PfCheckData | null) => {
    dispatch({ type: 'setPfcheck', value });
  }, []);

  const refreshStatus = useCallback(async () => {
    const result = await runAnonsurf('status', {
      profile: selectedProfile || undefined,
    });
    if (result.ok) {
      setStatus(getCommandPayload<StatusData>(result));
    }
    return result;
  }, [selectedProfile, setStatus]);

  const refreshLogs = useCallback(async () => {
    const result = await runAnonsurf('logs', {
      args: ['--lines', '120'],
    });
    if (result.ok) {
      setLogs(getCommandPayload<LogsData>(result));
    }
    return result;
  }, [setLogs]);

  const refreshVerify = useCallback(async () => {
    const result = await runAnonsurf('verify', {
      profile: selectedProfile || undefined,
    });
    if (result.ok) {
      setVerifyData(getCommandPayload<VerifyData>(result));
    }
    return result;
  }, [selectedProfile, setVerifyData]);

  const refreshPfcheck = useCallback(async () => {
    const result = await runAnonsurf('pfcheck', {
      profile: selectedProfile || undefined,
    });
    if (result.ok) {
      setPfcheck(getCommandPayload<PfCheckData>(result));
    }
    return result;
  }, [selectedProfile, setPfcheck]);

  useEffect(() => {
    void Promise.all([refreshStatus(), refreshLogs(), refreshVerify(), refreshPfcheck()]);
  }, [refreshLogs, refreshPfcheck, refreshStatus, refreshVerify]);

  const logsStreamRequest = useMemo(() => ({
    tool: 'anonsurf' as const,
    kind: 'logs' as const,
    args: ['--lines', '120'],
    intervalMs: 4_000,
  }), []);

  const statusStreamRequest = useMemo(() => ({
    tool: 'anonsurf' as const,
    kind: 'status' as const,
    profile: selectedProfile || undefined,
    intervalMs: 5_000,
  }), [selectedProfile]);

  const logsStream = useToolStream(logsStreamRequest, {
    onData: (event) => {
      const nextLogs = getLogsSnapshotData<LogsData>(event);
      if (!nextLogs) {
        return;
      }
      setLogs(nextLogs);
    },
    onError: (issue) => {
      appendActivity(`Logs stream manager: ${issue.message}`);
    },
  });

  const statusStream = useToolStream(statusStreamRequest, {
    onData: (event) => {
      const nextStatus = getStatusSnapshotData<StatusData>(event);
      if (!nextStatus) {
        return;
      }
      setStatus(nextStatus);
    },
    onError: (issue) => {
      setBackendIssue(issue);
      appendActivity(`Status stream manager: ${issue.message}`);
    },
  });

  const handleToggle = useCallback(async () => {
    const isActive = Boolean(status?.summary?.active);
    await execute(
      isActive ? 'Stopping anonsurf…' : 'Starting anonsurf…',
      () => isActive
        ? runAnonsurf('stop', { profile: selectedProfile || undefined, privileged: true })
        : runAnonsurf('start', { profile: selectedProfile || undefined, privileged: true, payload: { force: forceStart } }),
      async () => {
        await Promise.all([refreshStatus(), refreshLogs(), refreshVerify(), refreshPfcheck()]);
      },
    );
  }, [execute, forceStart, refreshLogs, refreshPfcheck, refreshStatus, refreshVerify, selectedProfile, status]);

  const handleNewnym = useCallback(async () => {
    await execute(
      'Requesting new Tor identity…',
      () => runAnonsurf('newnym', {
        profile: selectedProfile || undefined,
      }),
      async () => {
        await Promise.all([refreshStatus(), refreshVerify()]);
      },
    );
  }, [execute, refreshStatus, refreshVerify, selectedProfile]);

  const handleVerify = useCallback(async () => {
    setBusyAction('Collecting verification snapshot…');
    setBackendIssue(null);
    appendActivity('Collecting verification snapshot…');
    try {
      const result = await verifyAnonsurfWorkflow({ profile: selectedProfile || undefined });
      const summary = getVerifyWorkflowSummary<VerifyData, PfCheckData, StatusData>(result);
      if (summary?.failedEnvelope) {
        const message = getCommandErrorMessage(summary.failedEnvelope);
        setBackendIssue(issueFromEnvelope(summary.failedEnvelope));
        appendActivity(message);
        return;
      }
      setVerifyData(summary?.verifyData ?? null);
      setPfcheck(summary?.pfcheckData ?? null);
      setStatus(summary?.statusData ?? null);
      summary?.messages.forEach(appendActivity);
    } finally {
      setBusyAction('');
    }
  }, [appendActivity, selectedProfile, setBackendIssue, setBusyAction, setPfcheck, setStatus, setVerifyData]);

  const summary = status?.summary;
  const isActive = Boolean(summary?.active);

  return {
    handleNewnym,
    handleToggle,
    handleVerify,
    isActive,
    logs,
    logsStream,
    pfcheck,
    refreshLogs,
    refreshPfcheck,
    refreshStatus,
    refreshVerify,
    setLogs,
    setPfcheck,
    setStatus,
    setVerifyData,
    status,
    statusStream,
    summary,
    verifyData,
  };
}
