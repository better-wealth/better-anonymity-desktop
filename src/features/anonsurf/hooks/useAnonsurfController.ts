import { useCallback, useMemo, useReducer } from 'react';
import type { AppInfo, CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import { issueFromEnvelope } from '../../shared/backend-issues';
import { useAnonsurfConfig } from './useAnonsurfConfig';
import { useAnonsurfInstall } from './useAnonsurfInstall';
import { useAnonsurfStatus } from './useAnonsurfStatus';
import { anonsurfControllerShellReducer, createInitialAnonsurfControllerShellState } from '../state/controller';

export function useAnonsurfController(appInfo: AppInfo | null) {
  const [state, dispatch] = useReducer(anonsurfControllerShellReducer, undefined, createInitialAnonsurfControllerShellState);
  const { activity, backendIssue, busyAction, forceStart, selectedProfile, torUser } = state;

  const setBusyAction = useCallback((value: string) => {
    dispatch({ type: 'setBusyAction', value });
  }, []);

  const setBackendIssue = useCallback((value: typeof backendIssue) => {
    dispatch({ type: 'setBackendIssue', value });
  }, []);

  const appendActivity = useCallback((message: string) => {
    dispatch({ type: 'appendActivity', message });
  }, []);

  const setSelectedProfile = useCallback((value: string) => {
    dispatch({ type: 'setSelectedProfile', value });
  }, []);

  const setTorUser = useCallback((value: string) => {
    dispatch({ type: 'setTorUser', value });
  }, []);

  const setForceStart = useCallback((value: boolean) => {
    dispatch({ type: 'setForceStart', value });
  }, []);

  const execute = useCallback(async (
    label: string,
    action: () => Promise<CommandEnvelope>,
    onSuccess?: (result: CommandEnvelope) => Promise<void> | void,
  ) => {
    setBusyAction(label);
    setBackendIssue(null);
    appendActivity(label);
    try {
      const result = await action();
      if (!result.ok) {
        const issue = issueFromEnvelope(result);
        setBackendIssue(issue);
        appendActivity(result.error?.message ?? result.message ?? 'Backend command failed.');
        return result;
      }
      appendActivity(result.message);
      if (result.warnings.length > 0) {
        result.warnings.forEach((warning) => appendActivity(`Warning: ${warning}`));
      }
      await onSuccess?.(result);
      return result;
    } finally {
      setBusyAction('');
    }
  }, [appendActivity, setBackendIssue, setBusyAction]);

  const status = useAnonsurfStatus({
    appendActivity,
    execute,
    forceStart,
    selectedProfile,
    setBackendIssue,
    setBusyAction,
  });

  const config = useAnonsurfConfig({
    appendActivity,
    execute,
    refreshPfcheck: status.refreshPfcheck,
    refreshStatus: status.refreshStatus,
    refreshVerify: status.refreshVerify,
    selectedProfile,
    setBackendIssue,
    setBusyAction,
    setSelectedProfile,
    torUser,
  });

  const install = useAnonsurfInstall({
    appInfo,
    appendActivity,
    refreshConfig: config.refreshConfig,
    refreshPfcheck: status.refreshPfcheck,
    refreshStatus: status.refreshStatus,
    refreshVerify: status.refreshVerify,
    selectedProfile,
    setBackendIssue,
    setBusyAction,
  });

  const effectiveConfig = useMemo(
    () => status.status?.effective_config ?? config.config?.effective_config,
    [config.config?.effective_config, status.status?.effective_config],
  );

  return {
    activity,
    backendInfo: install.backendInfo,
    backendIssue,
    bridgeInput: config.bridgeInput,
    bridgeIssue: config.bridgeIssue,
    bridgeTransport: config.bridgeTransport,
    bridgeValidation: config.bridgeValidation,
    busyAction,
    config: config.config,
    configDirty: config.configDirty,
    configValidationEnvelope: config.configValidationEnvelope,
    deps: install.deps,
    editableConfig: config.editableConfig,
    effectiveConfig,
    forceStart,
    handleApplyPfRules: config.handleApplyPfRules,
    handleCheckInstallation: install.handleCheckInstallation,
    handleConfigInit: config.handleConfigInit,
    handleConfigSave: config.handleConfigSave,
    handleExportGeneratedFiles: config.handleExportGeneratedFiles,
    handleImportBridgeFile: config.handleImportBridgeFile,
    handleImportBridgeText: config.handleImportBridgeText,
    handleInit: config.handleInit,
    handleInstallDeps: install.handleInstallDeps,
    handleNewnym: status.handleNewnym,
    handleSaveGeneratedFile: config.handleSaveGeneratedFile,
    handleToggle: status.handleToggle,
    handleValidate: config.handleValidate,
    handleVerify: status.handleVerify,
    installCheck: install.installCheck,
    isActive: status.isActive,
    logs: status.logs,
    logsStream: status.logsStream,
    pfApplyMessage: config.pfApplyMessage,
    pfcheck: status.pfcheck,
    pfIssue: config.pfIssue,
    policyPreview: config.policyPreview,
    refreshConfig: config.refreshConfig,
    refreshDeps: install.refreshDeps,
    refreshLogs: status.refreshLogs,
    refreshPfcheck: status.refreshPfcheck,
    refreshPolicyPreview: config.refreshPolicyPreview,
    refreshStatus: status.refreshStatus,
    refreshVerify: status.refreshVerify,
    replaceBridges: config.replaceBridges,
    selectedProfile,
    setBridgeInput: config.setBridgeInput,
    setBridgeTransport: config.setBridgeTransport,
    setConfigDirty: config.setConfigDirty,
    setEditableConfig: config.setEditableConfig,
    setForceStart,
    setReplaceBridges: config.setReplaceBridges,
    setSelectedProfile,
    setTorUser,
    status: status.status,
    statusStream: status.statusStream,
    summary: status.summary,
    torUser,
    verifyData: status.verifyData,
  };
}
