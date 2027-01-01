import type { SetStateAction } from 'react';
import type { BridgeValidationResult, CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import type { BackendIssue } from '../../shared/backend-issues';
import type { ConfigData, PolicyShowData } from '../types';

export interface AnonsurfConfigState {
  config: ConfigData | null;
  policyPreview: PolicyShowData | null;
  bridgeTransport: string;
  replaceBridges: boolean;
  bridgeInput: string;
  bridgeValidation: BridgeValidationResult | null;
  editableConfig: string;
  configDirty: boolean;
  configValidationEnvelope: CommandEnvelope | null;
  pfApplyMessage: string;
  bridgeIssue: BackendIssue | null;
  pfIssue: BackendIssue | null;
}

export type AnonsurfConfigAction =
  | { type: 'setConfig'; update: SetStateAction<ConfigData | null> }
  | { type: 'setPolicyPreview'; value: PolicyShowData | null }
  | { type: 'setBridgeTransport'; value: string }
  | { type: 'setReplaceBridges'; value: boolean }
  | { type: 'setBridgeInput'; value: string }
  | { type: 'setBridgeValidation'; value: BridgeValidationResult | null }
  | { type: 'setEditableConfig'; value: string }
  | { type: 'setConfigDirty'; value: boolean }
  | { type: 'setConfigValidationEnvelope'; value: CommandEnvelope | null }
  | { type: 'setPfApplyMessage'; value: string }
  | { type: 'setBridgeIssue'; value: BackendIssue | null }
  | { type: 'setPfIssue'; value: BackendIssue | null };

export function createInitialAnonsurfConfigState(): AnonsurfConfigState {
  return {
    config: null,
    policyPreview: null,
    bridgeTransport: 'obfs4',
    replaceBridges: false,
    bridgeInput: '',
    bridgeValidation: null,
    editableConfig: '',
    configDirty: false,
    configValidationEnvelope: null,
    pfApplyMessage: '',
    bridgeIssue: null,
    pfIssue: null,
  };
}

export function anonsurfConfigReducer(state: AnonsurfConfigState, action: AnonsurfConfigAction): AnonsurfConfigState {
  switch (action.type) {
    case 'setConfig':
      return {
        ...state,
        config: typeof action.update === 'function' ? action.update(state.config) : action.update,
      };
    case 'setPolicyPreview':
      return { ...state, policyPreview: action.value };
    case 'setBridgeTransport':
      return { ...state, bridgeTransport: action.value };
    case 'setReplaceBridges':
      return { ...state, replaceBridges: action.value };
    case 'setBridgeInput':
      return { ...state, bridgeInput: action.value };
    case 'setBridgeValidation':
      return { ...state, bridgeValidation: action.value };
    case 'setEditableConfig':
      return { ...state, editableConfig: action.value };
    case 'setConfigDirty':
      return { ...state, configDirty: action.value };
    case 'setConfigValidationEnvelope':
      return { ...state, configValidationEnvelope: action.value };
    case 'setPfApplyMessage':
      return { ...state, pfApplyMessage: action.value };
    case 'setBridgeIssue':
      return { ...state, bridgeIssue: action.value };
    case 'setPfIssue':
      return { ...state, pfIssue: action.value };
    default:
      return state;
  }
}
