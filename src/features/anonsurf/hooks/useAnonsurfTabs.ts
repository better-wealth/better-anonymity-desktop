import { useCallback, useReducer } from 'react';
import { anonsurfControllerShellReducer, createInitialAnonsurfControllerShellState } from '../state/controller';

export type AnonsurfTabId = 'status' | 'guide' | 'advanced' | 'about';

export interface AnonsurfTabOption {
  id: AnonsurfTabId;
  label: string;
}

export const ANONSURF_TAB_OPTIONS: AnonsurfTabOption[] = [
  { id: 'status', label: 'Status' },
  { id: 'guide', label: 'Guide' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'about', label: 'About' },
];

export function useAnonsurfTabs(initialTab: AnonsurfTabId = 'status') {
  const [state, dispatch] = useReducer(
    anonsurfControllerShellReducer,
    undefined,
    () => ({ ...createInitialAnonsurfControllerShellState(), tab: initialTab }),
  );

  const setTab = useCallback((value: AnonsurfTabId) => {
    dispatch({ type: 'setTab', value });
  }, []);

  return {
    tab: state.tab,
    setTab,
    tabs: ANONSURF_TAB_OPTIONS,
  };
}
