import { useCallback, useEffect, useReducer } from 'react';
import type { BridgeValidationResult, CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import type { BackendIssue } from '../../shared/backend-issues';
import { issueFromEnvelope, issueFromMessage } from '../../shared/backend-issues';
import { applyAnonsurfPf, chooseFile, exportTextFiles, importAnonsurfBridges, saveAnonsurfConfig, saveTextFile, validateAnonsurfConfig } from '../../shared/bridge.js';
import { getCommandErrorMessage, getCommandPayload } from '../../shared/command-results';
import {
  getApplyAnonsurfPfSummary,
  getBridgeImportValidation,
  getExportDirectoryPath,
  getSaveTextFilePath,
} from '../../shared/helper-results';
import type { ConfigData, PfCheckData, PolicyShowData, StatusData, VerifyData } from '../types';
import { type ExecuteAnonsurfCommand, runAnonsurf } from './utils';
import { anonsurfConfigReducer, createInitialAnonsurfConfigState } from '../state/config';

export interface UseAnonsurfConfigOptions {
  selectedProfile: string;
  setSelectedProfile: (value: string) => void;
  torUser: string;
  appendActivity: (message: string) => void;
  execute: ExecuteAnonsurfCommand;
  setBusyAction: (value: string) => void;
  setBackendIssue: (issue: BackendIssue | null) => void;
  refreshStatus: () => Promise<CommandEnvelope>;
  refreshVerify: () => Promise<CommandEnvelope>;
  refreshPfcheck: () => Promise<CommandEnvelope>;
}

export function useAnonsurfConfig(options: UseAnonsurfConfigOptions) {
  const [state, dispatch] = useReducer(anonsurfConfigReducer, undefined, createInitialAnonsurfConfigState);
  const {
    appendActivity,
    execute,
    refreshPfcheck,
    refreshStatus,
    refreshVerify,
    selectedProfile,
    setBackendIssue,
    setBusyAction,
    setSelectedProfile,
    torUser,
  } = options;
  const {
    bridgeInput,
    bridgeIssue,
    bridgeTransport,
    bridgeValidation,
    config,
    configDirty,
    configValidationEnvelope,
    editableConfig,
    pfApplyMessage,
    pfIssue,
    policyPreview,
    replaceBridges,
  } = state;

  const setConfig = useCallback((update: ConfigData | null | ((current: ConfigData | null) => ConfigData | null)) => {
    dispatch({ type: 'setConfig', update });
  }, []);
  const setPolicyPreview = useCallback((value: PolicyShowData | null) => {
    dispatch({ type: 'setPolicyPreview', value });
  }, []);
  const setBridgeTransport = useCallback((value: string) => {
    dispatch({ type: 'setBridgeTransport', value });
  }, []);
  const setReplaceBridges = useCallback((value: boolean) => {
    dispatch({ type: 'setReplaceBridges', value });
  }, []);
  const setBridgeInput = useCallback((value: string) => {
    dispatch({ type: 'setBridgeInput', value });
  }, []);
  const setBridgeValidation = useCallback((value: BridgeValidationResult | null) => {
    dispatch({ type: 'setBridgeValidation', value });
  }, []);
  const setEditableConfig = useCallback((value: string) => {
    dispatch({ type: 'setEditableConfig', value });
  }, []);
  const setConfigDirty = useCallback((value: boolean) => {
    dispatch({ type: 'setConfigDirty', value });
  }, []);
  const setConfigValidationEnvelope = useCallback((value: CommandEnvelope | null) => {
    dispatch({ type: 'setConfigValidationEnvelope', value });
  }, []);
  const setPfApplyMessage = useCallback((value: string) => {
    dispatch({ type: 'setPfApplyMessage', value });
  }, []);
  const setBridgeIssue = useCallback((value: BackendIssue | null) => {
    dispatch({ type: 'setBridgeIssue', value });
  }, []);
  const setPfIssue = useCallback((value: BackendIssue | null) => {
    dispatch({ type: 'setPfIssue', value });
  }, []);

  const refreshConfig = useCallback(async () => {
    const result = await runAnonsurf('config', {
      profile: selectedProfile || undefined,
    });
    if (result.ok) {
      const data = getCommandPayload<ConfigData>(result);
      if (data) {
        setConfig(data);
        if (!configDirty) {
          setEditableConfig(data.raw_config);
        }
        const preferred = data.effective_config.profile_name || data.effective_config.default_profile || selectedProfile;
        if (preferred !== selectedProfile) {
          setSelectedProfile(preferred);
        }
      }
    }
    return result;
  }, [configDirty, selectedProfile, setConfig, setEditableConfig, setSelectedProfile]);

  const refreshPolicyPreview = useCallback(async () => {
    const result = await runAnonsurf('policy-show', {
      profile: selectedProfile || undefined,
    });
    if (result.ok) {
      setPolicyPreview(getCommandPayload<PolicyShowData>(result));
    } else {
      setPolicyPreview(null);
    }
    return result;
  }, [selectedProfile, setPolicyPreview]);

  useEffect(() => {
    void Promise.all([refreshConfig(), refreshPolicyPreview()]);
  }, [refreshConfig, refreshPolicyPreview]);

  useEffect(() => {
    if (!configDirty && config) {
      setEditableConfig(config.raw_config);
    }
  }, [config, configDirty, setEditableConfig]);

  const handleInit = useCallback(async () => {
    await execute(
      'Initializing backend resources…',
      () => runAnonsurf('init', {
        profile: selectedProfile || undefined,
        privileged: true,
        payload: torUser.trim() ? { torUser: torUser.trim() } : undefined,
      }),
      async () => {
        await Promise.all([refreshStatus(), refreshConfig(), refreshPfcheck(), refreshPolicyPreview()]);
      },
    );
  }, [execute, refreshConfig, refreshPfcheck, refreshPolicyPreview, refreshStatus, selectedProfile, torUser]);

  const handleConfigInit = useCallback(async () => {
    await execute(
      'Preparing config file…',
      () => runAnonsurf('config-init', {
        profile: selectedProfile || undefined,
        privileged: true,
      }),
      async () => {
        await refreshConfig();
      },
    );
  }, [execute, refreshConfig, selectedProfile]);

  const handleValidate = useCallback(async () => {
    await execute('Validating edited config.ini…', async () => {
      const result = await validateAnonsurfConfig({
        profile: selectedProfile || undefined,
        content: editableConfig,
      });
      setConfigValidationEnvelope(result.envelope);
      if (result.envelope.ok) {
        const payload = getCommandPayload<{ effective_config?: ConfigData['effective_config']; validation?: ConfigData['validation'] }>(result.envelope);
        if (payload) {
          setConfig((current) => current ? {
            ...current,
            effective_config: payload.effective_config ?? current.effective_config,
            validation: payload.validation ?? current.validation,
          } : current);
        }
      }
      return result.envelope;
    });
  }, [editableConfig, selectedProfile, setConfig, setConfigValidationEnvelope]);

  const handleConfigSave = useCallback(async () => {
    await execute(
      'Saving editable config.ini…',
      async () => {
        const result = await saveAnonsurfConfig({
          profile: selectedProfile || undefined,
          content: editableConfig,
        });
        setConfigValidationEnvelope(result.envelope);
        return result.envelope;
      },
      async () => {
        setConfigDirty(false);
        await Promise.all([refreshConfig(), refreshPolicyPreview(), refreshVerify(), refreshPfcheck()]);
      },
    );
  }, [editableConfig, refreshConfig, refreshPfcheck, refreshPolicyPreview, refreshVerify, setConfigDirty, setConfigValidationEnvelope]);

  const handleSaveGeneratedFile = useCallback(async (kind: 'torrc' | 'pf') => {
    const fileName = kind === 'torrc' ? 'torrc' : 'anonsurf.pf.conf';
    const content = kind === 'torrc' ? config?.torrc ?? '' : config?.pf_anchor ?? '';
    if (!content.trim()) {
      setBackendIssue(issueFromMessage(`No ${fileName} content is available yet.`, 'invalid_config'));
      return;
    }
    const result = await saveTextFile({
      title: `Save ${fileName}`,
      defaultFileName: fileName,
      content,
      filters: [{ name: 'Text', extensions: ['conf', 'txt', 'ini'] }],
    });
    const savedPath = getSaveTextFilePath(result);
    if (savedPath) {
      appendActivity(`Saved ${fileName} to ${savedPath}`);
    }
  }, [appendActivity, config?.pf_anchor, config?.torrc, setBackendIssue]);

  const handleExportGeneratedFiles = useCallback(async () => {
    const files = [
      { relativePath: 'config.ini', content: editableConfig || config?.raw_config || '' },
      { relativePath: 'torrc', content: config?.torrc || '' },
      { relativePath: 'anonsurf.pf.conf', content: config?.pf_anchor || '' },
    ].filter((entry) => entry.content.trim());
    const result = await exportTextFiles({
      title: 'Export Anonsurf generated files',
      suggestedFolderName: 'anonsurf-generated',
      files,
    });
    const directoryPath = getExportDirectoryPath(result);
    if (directoryPath) {
      appendActivity(`Exported generated files to ${directoryPath}`);
    }
  }, [appendActivity, config?.pf_anchor, config?.raw_config, config?.torrc, editableConfig]);

  const appendCleanBridgeIssue = useCallback((issue: BackendIssue | null) => {
    setBridgeIssue(issue);
  }, [setBridgeIssue]);

  const runBridgeImport = useCallback(async (lines?: string, filePath?: string) => {
    const result = await importAnonsurfBridges({
      profile: selectedProfile || undefined,
      transport: bridgeTransport.trim() || 'obfs4',
      replace: replaceBridges,
      lines,
      filePath,
    });
    setBridgeValidation(getBridgeImportValidation(result));
    if (!result.envelope.ok) {
      const message = getCommandErrorMessage(result.envelope);
      const issue = issueFromEnvelope(result.envelope);
      setBackendIssue(issue);
      setBridgeIssue(issue);
      appendActivity(message);
      return;
    }
    appendCleanBridgeIssue(null);
    appendActivity(result.envelope.message);
    setBridgeInput('');
    await Promise.all([refreshConfig(), refreshPolicyPreview(), refreshVerify(), refreshPfcheck()]);
  }, [appendCleanBridgeIssue, bridgeTransport, refreshConfig, refreshPfcheck, refreshPolicyPreview, refreshVerify, replaceBridges, selectedProfile, setBridgeInput, setBridgeIssue, setBridgeValidation]);

  const handleImportBridgeFile = useCallback(async () => {
    const picked = await chooseFile({
      title: 'Choose a Tor bridge file',
      buttonLabel: 'Import bridges',
      filters: [{ name: 'Text', extensions: ['txt', 'bridge', 'conf'] }],
    });
    if (picked.canceled || !picked.filePath) {
      return;
    }

    setBusyAction('Importing bridge lines…');
    setBackendIssue(null);
    appendCleanBridgeIssue(null);
    appendActivity('Importing bridge lines…');
    try {
      await runBridgeImport(undefined, picked.filePath);
    } finally {
      setBusyAction('');
    }
  }, [appendCleanBridgeIssue, runBridgeImport]);

  const handleImportBridgeText = useCallback(async () => {
    setBusyAction('Validating and importing bridge lines…');
    setBackendIssue(null);
    appendCleanBridgeIssue(null);
    appendActivity('Validating and importing bridge lines…');
    try {
      await runBridgeImport(bridgeInput, undefined);
    } finally {
      setBusyAction('');
    }
  }, [appendCleanBridgeIssue, bridgeInput, runBridgeImport]);

  const handleApplyPfRules = useCallback(async () => {
    if (!(config?.pf_anchor ?? '').trim()) {
      setBackendIssue(issueFromMessage('PF anchor preview is empty. Initialize the backend first.', 'invalid_config'));
      return;
    }

    setBusyAction('Applying generated PF anchor…');
    setBackendIssue(null);
    setPfIssue(null);
    setPfApplyMessage('');
    appendActivity('Applying generated PF anchor…');
    try {
      const result = await applyAnonsurfPf({
        profile: selectedProfile || undefined,
        content: editableConfig,
      });
      const summary = getApplyAnonsurfPfSummary<PfCheckData>(result);
      if (summary?.failedEnvelope) {
        const message = getCommandErrorMessage(summary.failedEnvelope);
        const issue = issueFromEnvelope(summary.failedEnvelope);
        setBackendIssue(issue);
        setPfIssue(issue);
        setPfApplyMessage(message);
        appendActivity(message);
      } else {
        const primaryMessage = summary?.messages[0] ?? '';
        setPfApplyMessage(primaryMessage);
        summary?.messages.forEach(appendActivity);
      }
      if (summary?.pfcheckEnvelope?.ok) {
        refreshPfcheck();
      }
    } finally {
      setBusyAction('');
    }
  }, [config?.pf_anchor, editableConfig, refreshPfcheck, refreshStatus, selectedProfile, setPfApplyMessage, setPfIssue]);

  return {
    bridgeInput,
    bridgeIssue,
    bridgeTransport,
    bridgeValidation,
    config,
    configDirty,
    configValidationEnvelope,
    editableConfig,
    handleApplyPfRules,
    handleConfigInit,
    handleConfigSave,
    handleExportGeneratedFiles,
    handleImportBridgeFile,
    handleImportBridgeText,
    handleInit,
    handleSaveGeneratedFile,
    handleValidate,
    pfApplyMessage,
    pfIssue,
    policyPreview,
    refreshConfig,
    refreshPolicyPreview,
    replaceBridges,
    setBridgeInput,
    setBridgeTransport,
    setConfig,
    setConfigDirty,
    setConfigValidationEnvelope,
    setEditableConfig,
    setPfIssue,
    setPolicyPreview,
    setReplaceBridges,
  };
}
