import type { SetStateAction } from 'react';

export interface MultitorConfiguratorControllerState {
  selectedGeneratedFileKey: string;
  editedGeneratedFiles: Record<string, string>;
  externalConfigPath: string;
  fileActionMessage: string;
  saveBusy: boolean;
  exportBusy: boolean;
  importBusy: boolean;
  pendingImportedFiles: Record<string, string> | null;
  validationOutput: string;
  validationTone: 'ok' | 'neutral' | 'danger';
  validationSource: string;
  policyPreview: string;
  bundleManifestReport: string;
  bundleManifestTone: 'ok' | 'neutral' | 'danger';
}

export type MultitorConfiguratorControllerAction =
  | { type: 'setSelectedGeneratedFileKey'; value: string }
  | { type: 'setEditedGeneratedFiles'; update: SetStateAction<Record<string, string>> }
  | { type: 'setExternalConfigPath'; value: string }
  | { type: 'setFileActionMessage'; value: string }
  | { type: 'setSaveBusy'; value: boolean }
  | { type: 'setExportBusy'; value: boolean }
  | { type: 'setImportBusy'; value: boolean }
  | { type: 'setPendingImportedFiles'; value: Record<string, string> | null }
  | { type: 'setValidationOutput'; value: string }
  | { type: 'setValidationTone'; value: 'ok' | 'neutral' | 'danger' }
  | { type: 'setValidationSource'; value: string }
  | { type: 'setPolicyPreview'; value: string }
  | { type: 'setBundleManifestReport'; value: string }
  | { type: 'setBundleManifestTone'; value: 'ok' | 'neutral' | 'danger' };

export function createInitialMultitorConfiguratorControllerState(manifestFileName: string): MultitorConfiguratorControllerState {
  return {
    selectedGeneratedFileKey: 'config',
    editedGeneratedFiles: {},
    externalConfigPath: '',
    fileActionMessage: 'Ready to save or export generated artifacts.',
    saveBusy: false,
    exportBusy: false,
    importBusy: false,
    pendingImportedFiles: null,
    validationOutput: 'No validation run yet.',
    validationTone: 'neutral',
    validationSource: 'generated configurator bundle',
    policyPreview: 'No policy preview yet.',
    bundleManifestReport: `Manifest export is ready. New bundles include ${manifestFileName} with schema v1, and the importer now exposes manifest-based migration hooks for future schema upgrades.`,
    bundleManifestTone: 'neutral',
  };
}

export function multitorConfiguratorControllerReducer(
  state: MultitorConfiguratorControllerState,
  action: MultitorConfiguratorControllerAction,
): MultitorConfiguratorControllerState {
  switch (action.type) {
    case 'setSelectedGeneratedFileKey':
      return { ...state, selectedGeneratedFileKey: action.value };
    case 'setEditedGeneratedFiles':
      return {
        ...state,
        editedGeneratedFiles: typeof action.update === 'function' ? action.update(state.editedGeneratedFiles) : action.update,
      };
    case 'setExternalConfigPath':
      return { ...state, externalConfigPath: action.value };
    case 'setFileActionMessage':
      return { ...state, fileActionMessage: action.value };
    case 'setSaveBusy':
      return { ...state, saveBusy: action.value };
    case 'setExportBusy':
      return { ...state, exportBusy: action.value };
    case 'setImportBusy':
      return { ...state, importBusy: action.value };
    case 'setPendingImportedFiles':
      return { ...state, pendingImportedFiles: action.value };
    case 'setValidationOutput':
      return { ...state, validationOutput: action.value };
    case 'setValidationTone':
      return { ...state, validationTone: action.value };
    case 'setValidationSource':
      return { ...state, validationSource: action.value };
    case 'setPolicyPreview':
      return { ...state, policyPreview: action.value };
    case 'setBundleManifestReport':
      return { ...state, bundleManifestReport: action.value };
    case 'setBundleManifestTone':
      return { ...state, bundleManifestTone: action.value };
    default:
      return state;
  }
}
