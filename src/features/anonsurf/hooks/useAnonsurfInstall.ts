import { useCallback, useEffect, useReducer } from 'react';
import type { AppInfo, CheckAnonsurfInstallationResult, CommandEnvelope, ToolBackendInfo } from '../../../../electron/backend/core/ipc-contract';
import type { BackendIssue } from '../../shared/backend-issues';
import { issueFromEnvelope } from '../../shared/backend-issues';
import type { ConfigData, DependencyData } from '../types';
import { getCommandErrorMessage, getCommandPayload } from '../../shared/command-results';
import { checkAnonsurfInstallation, getAppInfo, runCommand } from '../../shared/bridge.js';
import { getInstallationCheckSummary } from '../../shared/helper-results';
import { anonsurfInstallReducer, createInitialAnonsurfInstallState } from '../state/install';

export interface UseAnonsurfInstallOptions {
  appInfo: AppInfo | null;
  selectedProfile: string;
  appendActivity: (message: string) => void;
  setBusyAction: (value: string) => void;
  setBackendIssue: (issue: BackendIssue | null) => void;
  refreshConfig: () => Promise<CommandEnvelope>;
  refreshPfcheck: () => Promise<CommandEnvelope>;
  refreshStatus: () => Promise<CommandEnvelope>;
  refreshVerify: () => Promise<CommandEnvelope>;
}

export function useAnonsurfInstall(options: UseAnonsurfInstallOptions) {
  const [state, dispatch] = useReducer(anonsurfInstallReducer, options.appInfo, createInitialAnonsurfInstallState);
  const {
    appInfo,
    appendActivity,
    refreshConfig,
    refreshPfcheck,
    refreshStatus,
    refreshVerify,
    selectedProfile,
    setBackendIssue,
    setBusyAction,
  } = options;
  const { backendInfo, deps, installCheck } = state;

  useEffect(() => {
    dispatch({ type: 'syncFromAppInfo', appInfo: appInfo });
  }, [appInfo]);

  const setBackendInfo = useCallback((value: ToolBackendInfo | null) => {
    dispatch({ type: 'setBackendInfo', value });
  }, []);
  const setDeps = useCallback((value: DependencyData | null) => {
    dispatch({ type: 'setDeps', value });
  }, []);
  const setInstallCheck = useCallback((value: CheckAnonsurfInstallationResult | null) => {
    dispatch({ type: 'setInstallCheck', value });
  }, []);

  const refreshDeps = useCallback(async () => {
    const result = await runCommand({
      tool: 'anonsurf',
      action: 'deps',
    });
    if (result.ok) {
      setDeps(getCommandPayload<DependencyData>(result));
    }
    return result;
  }, [setDeps]);

  useEffect(() => {
    void refreshDeps();
  }, [refreshDeps]);

  const refreshBackendInfo = useCallback(async () => {
    const info = await getAppInfo();
    setBackendInfo(info.backends.anonsurf ?? null);
    return info.backends.anonsurf ?? null;
  }, [setBackendInfo]);

  const handleInstallDeps = useCallback(async () => {
    setBusyAction('Checking installation and installing missing dependencies…');
    setBackendIssue(null);
    appendActivity('Checking installation and installing missing dependencies…');
    try {
      const result = await checkAnonsurfInstallation({
        installMissing: true,
        profile: selectedProfile || undefined,
      });
      setInstallCheck(result);
      const summary = getInstallationCheckSummary<ConfigData>(result);
      if (summary?.failedEnvelope) {
        const message = getCommandErrorMessage(summary.failedEnvelope);
        setBackendIssue(issueFromEnvelope(summary.failedEnvelope));
        appendActivity(message);
      } else {
        summary?.messages.forEach(appendActivity);
      }
      await Promise.all([refreshDeps(), refreshBackendInfo(), refreshConfig(), refreshVerify(), refreshPfcheck(), refreshStatus()]);
    } finally {
      setBusyAction('');
    }
  }, [appendActivity, refreshBackendInfo, refreshConfig, refreshDeps, refreshPfcheck, refreshStatus, refreshVerify, selectedProfile, setBackendIssue, setBusyAction, setInstallCheck]);

  const handleCheckInstallation = useCallback(async () => {
    setBusyAction('Checking Anonsurf installation…');
    setBackendIssue(null);
    appendActivity('Checking Anonsurf installation…');
    try {
      const result = await checkAnonsurfInstallation({
        profile: selectedProfile || undefined,
      });
      setInstallCheck(result);
      const summary = getInstallationCheckSummary<ConfigData>(result);
      if (summary?.failedEnvelope) {
        const message = getCommandErrorMessage(summary.failedEnvelope);
        setBackendIssue(issueFromEnvelope(summary.failedEnvelope));
        appendActivity(message);
      } else {
        summary?.messages.forEach(appendActivity);
      }
      if (result.configEnvelope?.ok) {
        const configData = getCommandPayload<ConfigData>(result.configEnvelope);
        if (configData) {
          await refreshConfig();
        }
      }
      await Promise.all([refreshDeps(), refreshBackendInfo()]);
    } finally {
      setBusyAction('');
    }
  }, [appendActivity, refreshBackendInfo, refreshConfig, refreshDeps, refreshPfcheck, refreshStatus, refreshVerify, selectedProfile, setBackendIssue, setBusyAction, setInstallCheck]);

  return {
    backendInfo,
    deps,
    handleCheckInstallation,
    handleInstallDeps,
    installCheck,
    refreshBackendInfo,
    refreshDeps,
    setBackendInfo,
    setDeps,
    setInstallCheck,
  };
}
