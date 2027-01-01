import type { SetStateAction } from 'react';
import type { BackendIssue } from '../../shared/backend-issues';
import type { AnonsurfTabId } from '../hooks/useAnonsurfTabs';

export interface AnonsurfControllerShellState {
  tab: AnonsurfTabId;
  busyAction: string;
  backendIssue: BackendIssue | null;
  activity: string[];
  selectedProfile: string;
  torUser: string;
  forceStart: boolean;
}

export type AnonsurfControllerShellAction =
  | { type: 'setTab'; value: AnonsurfTabId }
  | { type: 'setBusyAction'; value: string }
  | { type: 'setBackendIssue'; value: BackendIssue | null }
  | { type: 'appendActivity'; message: string }
  | { type: 'setActivity'; update: SetStateAction<string[]> }
  | { type: 'setSelectedProfile'; value: string }
  | { type: 'setTorUser'; value: string }
  | { type: 'setForceStart'; value: boolean };

export function createInitialAnonsurfControllerShellState(): AnonsurfControllerShellState {
  return {
    tab: 'status',
    busyAction: '',
    backendIssue: null,
    activity: ['Renderer ready. Waiting for backend state…'],
    selectedProfile: 'default',
    torUser: '',
    forceStart: false,
  };
}

export function anonsurfControllerShellReducer(
  state: AnonsurfControllerShellState,
  action: AnonsurfControllerShellAction,
): AnonsurfControllerShellState {
  switch (action.type) {
    case 'setTab':
      return { ...state, tab: action.value };
    case 'setBusyAction':
      return { ...state, busyAction: action.value };
    case 'setBackendIssue':
      return { ...state, backendIssue: action.value };
    case 'appendActivity':
      return {
        ...state,
        activity: [`[${new Date().toLocaleTimeString()}] ${action.message}`, ...state.activity].slice(0, 32),
      };
    case 'setActivity':
      return {
        ...state,
        activity: typeof action.update === 'function' ? action.update(state.activity) : action.update,
      };
    case 'setSelectedProfile':
      return { ...state, selectedProfile: action.value };
    case 'setTorUser':
      return { ...state, torUser: action.value };
    case 'setForceStart':
      return { ...state, forceStart: action.value };
    default:
      return state;
  }
}
