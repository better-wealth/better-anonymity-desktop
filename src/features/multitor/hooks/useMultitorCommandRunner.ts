import { useCallback } from 'react';
import type { CommandEnvelope, MultitorCommandRequest } from '../../../../electron/backend/core/ipc-contract.js';
import type { BackendIssue } from '../../shared/backend-issues.js';
import { issueFromEnvelope } from '../../shared/backend-issues.js';
import { runCommand } from '../../shared/bridge.js';
import type { MultitorStatusSnapshot, MultitorVerifyResults } from '../types.js';

interface UseMultitorCommandRunnerOptions {
  setBusy: (value: boolean) => void;
  setBackendIssue: (issue: BackendIssue | null) => void;
  setLastEnvelope: (envelope: CommandEnvelope) => void;
  asStatusSnapshot: (envelope: CommandEnvelope | null | undefined) => MultitorStatusSnapshot | null;
  asVerifyResults: (envelope: CommandEnvelope | null | undefined) => MultitorVerifyResults | null;
  setStatusSnapshot: (value: MultitorStatusSnapshot) => void;
  setVerifyResults: (value: MultitorVerifyResults | null) => void;
  setLogOutput: (value: string) => void;
  asText: (envelope: CommandEnvelope | null | undefined) => string;
}

export function useMultitorCommandRunner({
  asStatusSnapshot,
  asText,
  asVerifyResults,
  setBackendIssue,
  setBusy,
  setLastEnvelope,
  setLogOutput,
  setStatusSnapshot,
  setVerifyResults,
}: UseMultitorCommandRunnerOptions) {
  return useCallback(async (request: MultitorCommandRequest) => {
    setBusy(true);
    setBackendIssue(null);
    try {
      const envelope = await runCommand(request);
      setLastEnvelope(envelope);
      if (!envelope.ok) {
        setBackendIssue(issueFromEnvelope(envelope));
      }
      const status = asStatusSnapshot(envelope);
      if (status) {
        setStatusSnapshot(status);
      }
      const verify = asVerifyResults(envelope);
      if (verify) {
        setVerifyResults(verify);
      }
      if (request.action === 'logs') {
        setLogOutput(asText(envelope));
      }
      return envelope;
    } finally {
      setBusy(false);
    }
  }, [asStatusSnapshot, asText, asVerifyResults, setBackendIssue, setBusy, setLastEnvelope, setLogOutput, setStatusSnapshot, setVerifyResults]);
}
