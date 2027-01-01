import { useCallback, useEffect, useMemo, useReducer, type Dispatch, type SetStateAction } from 'react';
import type { CommandEnvelope, MultitorAction, MultitorCommandRequest } from '../../../../electron/backend/core/ipc-contract';
import { issueFromHelperResult } from '../../shared/backend-issues';
import { chooseFile, exportTextFiles, importTextBundle, readTextFile, saveTextFile, validateMultitorBundle } from '../../shared/bridge.js';
import { getCommandText } from '../../shared/command-results';
import {
  getExportDirectoryPath,
  getExportWrittenFiles,
  getHelperErrorMessage,
  getImportBundleDirectoryPath,
  getImportBundleFiles,
  getImportBundleMissingFiles,
  getReadTextContent,
  getSaveTextFilePath,
} from '../../shared/helper-results';
import { multitorValidateCommand } from '../commands';
import { generatedBundleManifestContent } from '../import-export/export';
import { importMultitorBundleToConfiguratorState } from '../import-export/import';
import { MULTITOR_BUNDLE_IMPORT_FILE_NAMES, MULTITOR_BUNDLE_MANIFEST_FILE_NAME } from '../import-export/manifest';
import { formatMultitorValidationReport, generatedConfigFiles, validationBundleFiles } from '../config/generate';
import { ANONYMITY_PRESETS, type GeneratedConfigFile, type MultitorConfiguratorState } from '../config/state';
import { importConfiguratorStateFromConfigJson } from '../config/validate';
import { BRIDGE_EXAMPLES } from '../config/bridges';
import type { MultitorStatusSnapshot } from '../types';
import {
  createInitialMultitorConfiguratorControllerState,
  multitorConfiguratorControllerReducer,
} from '../state/configurator';

function extensionFiltersForFile(file: GeneratedConfigFile): Array<{ name: string; extensions: string[] }> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'txt';
  const extensionMap: Record<string, string[]> = {
    json: ['json'],
    cfg: ['cfg', 'conf'],
    conf: ['conf', 'cfg'],
    ini: ['ini', 'txt'],
    txt: ['txt'],
    pf: ['pf', 'conf'],
  };
  return [{ name: `${extension.toUpperCase()} files`, extensions: extensionMap[extension] ?? [extension] }];
}

export interface UseMultitorConfiguratorOptions {
  appVersion: string | null;
  configState: MultitorConfiguratorState;
  engine: 'python' | 'bash';
  runCommand: (action: MultitorAction, args?: string[], privileged?: boolean) => Promise<CommandEnvelope>;
  runRequest: (request: MultitorCommandRequest) => Promise<CommandEnvelope>;
  setConfigState: Dispatch<SetStateAction<MultitorConfiguratorState>>;
  statusSnapshot: MultitorStatusSnapshot | null;
}

export function useMultitorConfigurator(options: UseMultitorConfiguratorOptions) {
  const { appVersion, configState, engine, runCommand, runRequest, setConfigState, statusSnapshot } = options;
  const [state, dispatch] = useReducer(
    multitorConfiguratorControllerReducer,
    undefined,
    () => createInitialMultitorConfiguratorControllerState(MULTITOR_BUNDLE_MANIFEST_FILE_NAME),
  );
  const {
    bundleManifestReport,
    bundleManifestTone,
    editedGeneratedFiles,
    exportBusy,
    externalConfigPath,
    fileActionMessage,
    importBusy,
    pendingImportedFiles,
    policyPreview,
    saveBusy,
    selectedGeneratedFileKey,
    validationOutput,
    validationSource,
    validationTone,
  } = state;

  const setEditedGeneratedFiles = useCallback((update: SetStateAction<Record<string, string>>) => {
    dispatch({ type: 'setEditedGeneratedFiles', update });
  }, []);

  const setConfigNumber = useCallback((key: keyof MultitorConfiguratorState, value: number) => {
    setConfigState((current) => ({
      ...current,
      [key]: Number.isFinite(value) ? value : 0,
    }));
  }, [setConfigState]);

  const setConfigText = useCallback((key: keyof MultitorConfiguratorState, value: string) => {
    setConfigState((current) => ({
      ...current,
      [key]: value,
    }));
  }, [setConfigState]);

  const setConfigBoolean = useCallback((key: keyof MultitorConfiguratorState, value: boolean) => {
    setConfigState((current) => ({
      ...current,
      [key]: value,
    }));
  }, [setConfigState]);

  const generatedFiles = useMemo(() => generatedConfigFiles(configState), [configState]);
  const editableGeneratedFiles = useMemo(
    () => generatedFiles.map((file) => ({ ...file, content: editedGeneratedFiles[file.key] ?? file.content })),
    [editedGeneratedFiles, generatedFiles],
  );
  const selectedGeneratedFile = editableGeneratedFiles.find((file) => file.key === selectedGeneratedFileKey) ?? editableGeneratedFiles[0] ?? null;

  useEffect(() => {
    dispatch({
      type: 'setEditedGeneratedFiles',
      update: Object.fromEntries(generatedFiles.map((file) => [file.key, file.content])),
    });
  }, [generatedFiles]);

  useEffect(() => {
    if (!pendingImportedFiles) {
      return;
    }
    dispatch({
      type: 'setEditedGeneratedFiles',
      update: (current) => ({
        ...current,
        ...pendingImportedFiles,
      }),
    });
    dispatch({ type: 'setPendingImportedFiles', value: null });
  }, [generatedFiles, pendingImportedFiles]);

  useEffect(() => {
    if (statusSnapshot?.policy) {
      dispatch({ type: 'setPolicyPreview', value: JSON.stringify(statusSnapshot.policy, null, 2) });
    }
  }, [statusSnapshot]);

  const applyAnonymityPreset = useCallback((level: MultitorConfiguratorState['anonymityLevel']) => {
    setConfigState((current) => ({
      ...current,
      anonymityLevel: level,
      ...ANONYMITY_PRESETS[level],
    }));
  }, [setConfigState]);

  const changeBridgeTransport = useCallback((transport: MultitorConfiguratorState['bridgeTransport']) => {
    setConfigState((current) => ({
      ...current,
      bridgeTransport: transport,
      bridgeLines: BRIDGE_EXAMPLES[transport],
    }));
  }, [setConfigState]);

  const chooseBridgeFile = useCallback(async () => {
    const result = await chooseFile({
      title: 'Choose bridge file',
      buttonLabel: 'Use bridge file',
      filters: [{ name: 'Bridge files', extensions: ['txt', 'bridges', 'conf'] }],
    });
    if (!result.canceled && result.filePath) {
      setConfigText('bridgeFilePath', result.filePath);
      dispatch({ type: 'setFileActionMessage', value: `Selected bridge file ${result.filePath}` });
    }
  }, [setConfigText]);

  const chooseExternalConfigFile = useCallback(async () => {
    const result = await chooseFile({
      title: 'Choose Multi-Tor config file',
      buttonLabel: 'Use config',
      filters: [{ name: 'Config files', extensions: ['json', 'conf', 'cfg'] }],
    });
    if (!result.canceled && result.filePath) {
      dispatch({ type: 'setExternalConfigPath', value: result.filePath });
      dispatch({ type: 'setFileActionMessage', value: `Selected external config ${result.filePath}` });
    }
  }, []);

  const setCurrentGeneratedFileContent = useCallback((value: string) => {
    if (!selectedGeneratedFile) {
      return;
    }
    dispatch({
      type: 'setEditedGeneratedFiles',
      update: (current) => ({
        ...current,
        [selectedGeneratedFile.key]: value,
      }),
    });
  }, [selectedGeneratedFile]);

  const resetCurrentGeneratedFile = useCallback(() => {
    const original = generatedFiles.find((file) => file.key === selectedGeneratedFileKey);
    if (!original) {
      return;
    }
    dispatch({
      type: 'setEditedGeneratedFiles',
      update: (current) => ({
        ...current,
        [selectedGeneratedFileKey]: original.content,
      }),
    });
    dispatch({ type: 'setFileActionMessage', value: `Reset ${original.name} to the latest generated preview.` });
  }, [generatedFiles, selectedGeneratedFileKey]);

  const saveCurrentGeneratedFile = useCallback(async () => {
    if (!selectedGeneratedFile) {
      return;
    }
    dispatch({ type: 'setSaveBusy', value: true });
    try {
      const result = await saveTextFile({
        title: `Save ${selectedGeneratedFile.name}`,
        buttonLabel: 'Save file',
        defaultFileName: selectedGeneratedFile.name,
        filters: extensionFiltersForFile(selectedGeneratedFile),
        content: selectedGeneratedFile.content,
      });
      if (result.canceled) {
        dispatch({ type: 'setFileActionMessage', value: 'Save cancelled.' });
      } else if (result.error) {
        const issue = issueFromHelperResult(result);
        dispatch({ type: 'setFileActionMessage', value: issue ? `${issue.title}: ${issue.message}` : `Save failed: ${getHelperErrorMessage(result, 'Save failed.')}` });
      } else {
        dispatch({ type: 'setFileActionMessage', value: `Saved ${selectedGeneratedFile.name} to ${getSaveTextFilePath(result)}` });
      }
    } finally {
      dispatch({ type: 'setSaveBusy', value: false });
    }
  }, [selectedGeneratedFile]);

  const exportAllGeneratedFiles = useCallback(async () => {
    dispatch({ type: 'setExportBusy', value: true });
    try {
      const result = await exportTextFiles({
        title: 'Export generated Multi-Tor config bundle',
        buttonLabel: 'Export bundle',
        suggestedFolderName: `multitor-config-${new Date().toISOString().slice(0, 10)}`,
        files: [
          ...editableGeneratedFiles.map((file) => ({
            relativePath: file.name,
            content: file.content,
          })),
          {
            relativePath: MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
            content: generatedBundleManifestContent(editableGeneratedFiles, appVersion),
          },
        ],
      });
      if (result.canceled) {
        dispatch({ type: 'setFileActionMessage', value: 'Export cancelled.' });
      } else if (result.error) {
        const issue = issueFromHelperResult(result);
        dispatch({ type: 'setFileActionMessage', value: issue ? `${issue.title}: ${issue.message}` : `Export failed: ${getHelperErrorMessage(result, 'Export failed.')}` });
      } else {
        dispatch({ type: 'setBundleManifestReport', value: generatedBundleManifestContent(editableGeneratedFiles, appVersion) });
        dispatch({ type: 'setBundleManifestTone', value: 'ok' });
        dispatch({
          type: 'setFileActionMessage',
          value: `Exported ${getExportWrittenFiles(result).length} files to ${getExportDirectoryPath(result)}, including ${MULTITOR_BUNDLE_MANIFEST_FILE_NAME}.`,
        });
      }
    } finally {
      dispatch({ type: 'setExportBusy', value: false });
    }
  }, [editableGeneratedFiles, appVersion]);

  const importCurrentGeneratedFile = useCallback(async () => {
    if (!selectedGeneratedFile) {
      return;
    }
    dispatch({ type: 'setImportBusy', value: true });
    try {
      const result = await readTextFile({
        title: `Load ${selectedGeneratedFile.name}`,
        buttonLabel: 'Load file',
        filters: extensionFiltersForFile(selectedGeneratedFile),
      });
      if (result.canceled) {
        dispatch({ type: 'setFileActionMessage', value: 'Load cancelled.' });
        return;
      }
      const readContent = getReadTextContent(result);
      if (result.error || typeof readContent !== 'string') {
        const issue = issueFromHelperResult(result);
        dispatch({
          type: 'setFileActionMessage',
          value: issue ? `${issue.title}: ${issue.message}` : `Load failed: ${getHelperErrorMessage(result, 'No content returned.')}`,
        });
        return;
      }

      if (selectedGeneratedFile.key === 'config') {
        const imported = importConfiguratorStateFromConfigJson(readContent, configState);
        setConfigState(imported.state);
        dispatch({ type: 'setPendingImportedFiles', value: { config: readContent } });
        dispatch({
          type: 'setFileActionMessage',
          value: imported.warnings.length > 0
            ? `Loaded ${selectedGeneratedFile.name} from ${result.filePath}. ${imported.warnings.join(' ')}`
            : `Loaded ${selectedGeneratedFile.name} from ${result.filePath}.`,
        });
        return;
      }

      if (selectedGeneratedFile.key === 'bridges') {
        setConfigState((current) => ({
          ...current,
          bridgeLines: readContent ?? '',
          useBridges: Boolean((readContent ?? '').trim()) || current.useBridges,
        }));
      }

      dispatch({
        type: 'setEditedGeneratedFiles',
        update: (current) => ({
          ...current,
          [selectedGeneratedFile.key]: readContent ?? '',
        }),
      });
      dispatch({ type: 'setFileActionMessage', value: `Loaded ${selectedGeneratedFile.name} from ${result.filePath}.` });
    } finally {
      dispatch({ type: 'setImportBusy', value: false });
    }
  }, [configState, selectedGeneratedFile, setConfigState]);

  const importGeneratedBundle = useCallback(async () => {
    dispatch({ type: 'setImportBusy', value: true });
    try {
      const result = await importTextBundle({
        title: 'Import generated Multi-Tor config bundle',
        buttonLabel: 'Import bundle',
        manifestFileName: MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
        expectedFiles: [...MULTITOR_BUNDLE_IMPORT_FILE_NAMES],
      });
      if (result.canceled) {
        dispatch({ type: 'setFileActionMessage', value: 'Bundle import cancelled.' });
        return;
      }
      if (result.error) {
        const issue = issueFromHelperResult(result);
        dispatch({ type: 'setFileActionMessage', value: issue ? `${issue.title}: ${issue.message}` : `Bundle import failed: ${getHelperErrorMessage(result, 'Bundle import failed.')}` });
        return;
      }

      const importedFiles = getImportBundleFiles(result);
      const importedBundle = importMultitorBundleToConfiguratorState(importedFiles, configState);
      dispatch({ type: 'setBundleManifestReport', value: importedBundle.summary });
      dispatch({
        type: 'setBundleManifestTone',
        value: !importedBundle.ok ? 'danger' : importedBundle.migration.migrated ? 'ok' : importedBundle.validation.mode === 'legacy' ? 'neutral' : 'ok',
      });

      if (!importedBundle.ok) {
        dispatch({ type: 'setFileActionMessage', value: `Bundle import failed. ${importedBundle.errors.join(' ')}` });
        return;
      }

      setConfigState(importedBundle.state);
      dispatch({ type: 'setPendingImportedFiles', value: importedBundle.importedByKey });

      const firstImportedKey = generatedFiles.find((file) => typeof importedBundle.validation.importedByName[file.name] === 'string')?.key;
      if (firstImportedKey) {
        dispatch({ type: 'setSelectedGeneratedFileKey', value: firstImportedKey });
      }

      const messages = [
        importedBundle.validation.mode === 'manifest'
          ? `Imported ${importedFiles.length} file(s) from ${getImportBundleDirectoryPath(result)} with manifest validation.`
          : `Imported ${importedFiles.length} file(s) from ${getImportBundleDirectoryPath(result)} as a legacy bundle.`,
      ];
      if (importedBundle.migration.migrated) {
        messages.push(`Migration applied from ${importedBundle.migration.fromConfigSchema ?? 'legacy'} to ${importedBundle.migration.toConfigSchema}.`);
      }
      if (getImportBundleMissingFiles(result).length > 0) {
        messages.push(`Missing: ${getImportBundleMissingFiles(result).join(', ')}.`);
      }
      if (importedBundle.warnings.length > 0) {
        messages.push(importedBundle.warnings.join(' '));
      }
      dispatch({ type: 'setFileActionMessage', value: messages.join(' ') });
    } finally {
      dispatch({ type: 'setImportBusy', value: false });
    }
  }, [configState, generatedFiles, setConfigState]);

  const validateConfiguratorSelection = useCallback(async () => {
    dispatch({ type: 'setValidationTone', value: 'neutral' });

    if (externalConfigPath.trim()) {
      const envelope = await runRequest(multitorValidateCommand(engine, externalConfigPath.trim()));
      dispatch({ type: 'setValidationSource', value: `external config: ${externalConfigPath.trim()}` });
      dispatch({ type: 'setValidationTone', value: envelope.ok ? 'ok' : 'danger' });
      dispatch({ type: 'setValidationOutput', value: formatMultitorValidationReport(envelope, `external config: ${externalConfigPath.trim()}`) });
      return;
    }

    const result = await validateMultitorBundle({
      engine: engine,
      files: validationBundleFiles(editableGeneratedFiles),
    });
    const envelope = result.envelope;
    dispatch({ type: 'setValidationSource', value: 'generated configurator bundle' });
    dispatch({ type: 'setValidationTone', value: envelope.ok ? 'ok' : 'danger' });
    dispatch({ type: 'setValidationOutput', value: formatMultitorValidationReport(envelope, 'generated configurator bundle') });
  }, [editableGeneratedFiles, engine, externalConfigPath, runRequest]);

  const loadBackendExample = useCallback(async () => {
    const envelope = await runCommand('config-example');
    const exampleText = getCommandText(envelope);
    dispatch({ type: 'setSelectedGeneratedFileKey', value: 'config' });
    dispatch({
      type: 'setEditedGeneratedFiles',
      update: (current) => ({
        ...current,
        config: exampleText,
      }),
    });
    dispatch({ type: 'setFileActionMessage', value: 'Loaded backend example into config.json preview.' });
  }, [runCommand]);

  const refreshPolicyPreview = useCallback(async () => {
    const envelope = await runCommand('policy-list');
    dispatch({
      type: 'setPolicyPreview',
      value: getCommandText(envelope),
    });
  }, [runCommand]);

  return {
    applyAnonymityPreset,
    bundleManifestReport,
    bundleManifestTone,
    changeBridgeTransport,
    chooseBridgeFile,
    chooseExternalConfigFile,
    configState: configState,
    editableGeneratedFiles,
    exportAllGeneratedFiles,
    exportBusy,
    externalConfigPath,
    fileActionMessage,
    generatedFiles,
    importBusy,
    importCurrentGeneratedFile,
    importGeneratedBundle,
    loadBackendExample,
    policyPreview,
    refreshPolicyPreview,
    resetCurrentGeneratedFile,
    saveBusy,
    saveCurrentGeneratedFile,
    selectedGeneratedFile,
    selectedGeneratedFileKey,
    setConfigBoolean,
    setConfigNumber,
    setConfigState: setConfigState,
    setConfigText,
    setCurrentGeneratedFileContent,
    setExternalConfigPath: (value: string) => dispatch({ type: 'setExternalConfigPath', value }),
    setSelectedGeneratedFileKey: (value: string) => dispatch({ type: 'setSelectedGeneratedFileKey', value }),
    validationOutput,
    validationSource,
    validationTone,
    validateConfiguratorSelection,
  };
}
