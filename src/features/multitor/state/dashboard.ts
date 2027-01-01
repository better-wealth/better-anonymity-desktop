import type {
  ApplyPfRulesResult,
  BridgeValidationResult,
  CommandEnvelope,
  HaproxyStatsResult,
  NetworkInterfacesResult,
  ProxyTestResult,
} from '../../../../electron/backend/core/ipc-contract';
import type { BackendIssue } from '../../shared/backend-issues';
import type { MultitorStatusSnapshot, MultitorVerifyResults } from '../types';

export interface MultitorDashboardState {
  busy: boolean;
  statusStreaming: boolean;
  statusSnapshot: MultitorStatusSnapshot | null;
  statusHistory: MultitorStatusSnapshot[];
  verifyResults: MultitorVerifyResults | null;
  logOutput: string;
  lastEnvelope: CommandEnvelope | null;
  backendIssue: BackendIssue | null;
  networkSnapshot: NetworkInterfacesResult | null;
  haproxyStats: HaproxyStatsResult | null;
  connectionTests: ProxyTestResult | null;
  bridgeMessage: string;
  pfApplyMessage: string;
  bridgeValidation: string[];
  bridgeValidationResult: BridgeValidationResult | null;
  pfApplyResult: ApplyPfRulesResult | null;
}

export type MultitorDashboardAction =
  | { type: 'setBusy'; value: boolean }
  | { type: 'setStatusStreaming'; value: boolean }
  | { type: 'pushStatusSnapshot'; snapshot: MultitorStatusSnapshot; limit?: number }
  | { type: 'setVerifyResults'; value: MultitorVerifyResults | null }
  | { type: 'setLogOutput'; value: string }
  | { type: 'setLastEnvelope'; value: CommandEnvelope | null }
  | { type: 'setBackendIssue'; value: BackendIssue | null }
  | { type: 'setNetworkSnapshot'; value: NetworkInterfacesResult | null }
  | { type: 'setHaproxyStats'; value: HaproxyStatsResult | null }
  | { type: 'setConnectionTests'; value: ProxyTestResult | null }
  | { type: 'setBridgeMessage'; value: string }
  | { type: 'setPfApplyMessage'; value: string }
  | { type: 'setBridgeValidation'; value: string[] }
  | { type: 'setBridgeValidationResult'; value: BridgeValidationResult | null }
  | { type: 'setPfApplyResult'; value: ApplyPfRulesResult | null };

export function createInitialMultitorDashboardState(): MultitorDashboardState {
  return {
    busy: false,
    statusStreaming: true,
    statusSnapshot: null,
    statusHistory: [],
    verifyResults: null,
    logOutput: 'No log output yet.',
    lastEnvelope: null,
    backendIssue: null,
    networkSnapshot: null,
    haproxyStats: null,
    connectionTests: null,
    bridgeMessage: 'Paste bridge lines and validate them through the main-process validator.',
    pfApplyMessage: 'PF rules are ready to apply when you confirm sudo access.',
    bridgeValidation: ['Paste one bridge line per line.'],
    bridgeValidationResult: null,
    pfApplyResult: null,
  };
}

export function multitorDashboardReducer(state: MultitorDashboardState, action: MultitorDashboardAction): MultitorDashboardState {
  switch (action.type) {
    case 'setBusy':
      return { ...state, busy: action.value };
    case 'setStatusStreaming':
      return { ...state, statusStreaming: action.value };
    case 'pushStatusSnapshot':
      return {
        ...state,
        statusSnapshot: action.snapshot,
        statusHistory: [...state.statusHistory, action.snapshot].slice(-(action.limit ?? 12)),
      };
    case 'setVerifyResults':
      return { ...state, verifyResults: action.value };
    case 'setLogOutput':
      return { ...state, logOutput: action.value };
    case 'setLastEnvelope':
      return { ...state, lastEnvelope: action.value };
    case 'setBackendIssue':
      return { ...state, backendIssue: action.value };
    case 'setNetworkSnapshot':
      return { ...state, networkSnapshot: action.value };
    case 'setHaproxyStats':
      return { ...state, haproxyStats: action.value };
    case 'setConnectionTests':
      return { ...state, connectionTests: action.value };
    case 'setBridgeMessage':
      return { ...state, bridgeMessage: action.value };
    case 'setPfApplyMessage':
      return { ...state, pfApplyMessage: action.value };
    case 'setBridgeValidation':
      return { ...state, bridgeValidation: action.value };
    case 'setBridgeValidationResult':
      return { ...state, bridgeValidationResult: action.value };
    case 'setPfApplyResult':
      return { ...state, pfApplyResult: action.value };
    default:
      return state;
  }
}
