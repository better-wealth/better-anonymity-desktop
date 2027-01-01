import type { AppInfo, CheckAnonsurfInstallationResult, ToolBackendInfo } from '../../../../electron/backend/core/ipc-contract';
import type { DependencyData } from '../types';

export interface AnonsurfInstallState {
  backendInfo: ToolBackendInfo | null;
  deps: DependencyData | null;
  installCheck: CheckAnonsurfInstallationResult | null;
}

export type AnonsurfInstallAction =
  | { type: 'syncFromAppInfo'; appInfo: AppInfo | null }
  | { type: 'setBackendInfo'; value: ToolBackendInfo | null }
  | { type: 'setDeps'; value: DependencyData | null }
  | { type: 'setInstallCheck'; value: CheckAnonsurfInstallationResult | null };

export function createInitialAnonsurfInstallState(appInfo: AppInfo | null): AnonsurfInstallState {
  return {
    backendInfo: appInfo?.backends.anonsurf ?? null,
    deps: null,
    installCheck: null,
  };
}

export function anonsurfInstallReducer(state: AnonsurfInstallState, action: AnonsurfInstallAction): AnonsurfInstallState {
  switch (action.type) {
    case 'syncFromAppInfo':
      return { ...state, backendInfo: action.appInfo?.backends.anonsurf ?? null };
    case 'setBackendInfo':
      return { ...state, backendInfo: action.value };
    case 'setDeps':
      return { ...state, deps: action.value };
    case 'setInstallCheck':
      return { ...state, installCheck: action.value };
    default:
      return state;
  }
}
