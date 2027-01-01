import type { LogsData, PfCheckData, StatusData, VerifyData } from '../types';

export interface AnonsurfStatusState {
  status: StatusData | null;
  logs: LogsData | null;
  verifyData: VerifyData | null;
  pfcheck: PfCheckData | null;
}

export type AnonsurfStatusAction =
  | { type: 'setStatus'; value: StatusData | null }
  | { type: 'setLogs'; value: LogsData | null }
  | { type: 'setVerifyData'; value: VerifyData | null }
  | { type: 'setPfcheck'; value: PfCheckData | null };

export function createInitialAnonsurfStatusState(): AnonsurfStatusState {
  return {
    status: null,
    logs: null,
    verifyData: null,
    pfcheck: null,
  };
}

export function anonsurfStatusReducer(state: AnonsurfStatusState, action: AnonsurfStatusAction): AnonsurfStatusState {
  switch (action.type) {
    case 'setStatus':
      return { ...state, status: action.value };
    case 'setLogs':
      return { ...state, logs: action.value };
    case 'setVerifyData':
      return { ...state, verifyData: action.value };
    case 'setPfcheck':
      return { ...state, pfcheck: action.value };
    default:
      return state;
  }
}
