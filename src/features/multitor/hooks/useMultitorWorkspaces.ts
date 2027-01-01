import { useEffect, useMemo, useReducer } from 'react';
import { DEFAULT_WORKSPACE_ID, loadBaselineStore, saveBaselineStore } from '../storage';
import type { MultitorStatusSnapshot } from '../types';
import { createInitialMultitorWorkspaceState, multitorWorkspaceReducer } from '../state/reducer';
import {
  selectActiveBaselineSlotIds,
  selectActiveWorkspace,
  selectBaselineSlotsByKey,
  selectLiveEntriesByKey,
} from '../state/selectors';

function buildDefaultBaselineName(): string {
  return `Baseline ${new Date().toLocaleTimeString()}`;
}

function slugifyWorkspaceName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace';
}

export function useMultitorWorkspaces(statusSnapshot: MultitorStatusSnapshot | null, statusHistory: MultitorStatusSnapshot[]) {
  const [state, dispatch] = useReducer(multitorWorkspaceReducer, undefined, () => createInitialMultitorWorkspaceState(loadBaselineStore()));

  useEffect(() => {
    saveBaselineStore(state.store);
  }, [state.store]);

  const workspaces = state.store.workspaces;
  const activeWorkspace = useMemo(() => selectActiveWorkspace(state), [state]);
  const activeBaselineSlotIds = useMemo(() => selectActiveBaselineSlotIds(state), [state]);
  const baselineSlotsByKey = useMemo(() => selectBaselineSlotsByKey(state), [state]);
  const liveEntriesByKey = useMemo(() => selectLiveEntriesByKey(statusSnapshot, statusHistory), [statusHistory, statusSnapshot]);

  function toggleDrawer(key: string) {
    dispatch({ type: 'toggleDrawer', key });
  }

  function togglePin(key: string) {
    dispatch({ type: 'togglePin', key });
  }

  function freezeKey(key: string) {
    dispatch({ type: 'freezeKey', key, entries: liveEntriesByKey[key] ?? [] });
  }

  function switchWorkspace(id: string) {
    dispatch({ type: 'switchWorkspace', id });
    dispatch({ type: 'setPersistenceMessage', message: `Switched to workspace ${workspaces[id]?.name ?? id}` });
  }

  function createWorkspace() {
    const name = state.workspaceDraftName.trim() || `Workspace ${Object.keys(workspaces).length + 1}`;
    let id = slugifyWorkspaceName(name);
    while (workspaces[id]) {
      id = `${id}-${Math.floor(Math.random() * 1000)}`;
    }
    dispatch({ type: 'createWorkspace', id, name });
    dispatch({ type: 'setPersistenceMessage', message: `Created workspace ${name}` });
  }

  function renameWorkspace() {
    const currentName = activeWorkspace.name;
    const nextName = window.prompt('Rename workspace', currentName)?.trim();
    if (!nextName || nextName === currentName) {
      return;
    }
    dispatch({ type: 'renameActiveWorkspace', name: nextName });
    dispatch({ type: 'setPersistenceMessage', message: `Renamed workspace to ${nextName}` });
  }

  function deleteWorkspace() {
    const ids = Object.keys(workspaces);
    if (ids.length <= 1) {
      dispatch({ type: 'setPersistenceMessage', message: 'At least one workspace must remain' });
      return;
    }
    if (!window.confirm(`Delete workspace "${activeWorkspace.name}" and its saved baselines?`)) {
      return;
    }
    const nextIds = ids.filter((id) => id !== state.store.activeWorkspaceId);
    const nextActiveWorkspaceId = nextIds[0] ?? DEFAULT_WORKSPACE_ID;
    dispatch({ type: 'deleteActiveWorkspace', nextActiveWorkspaceId });
    dispatch({ type: 'setPersistenceMessage', message: `Deleted workspace ${activeWorkspace.name}` });
  }

  function saveFrozenToBaseline(key: string) {
    const entries = state.frozenEntries[key] ?? [];
    if (entries.length === 0) {
      dispatch({ type: 'setPersistenceMessage', message: 'Freeze a drawer snapshot before saving a baseline' });
      return;
    }
    const slotName = (state.baselineDraftNames[key] ?? '').trim() || buildDefaultBaselineName();
    dispatch({
      type: 'saveFrozenToBaseline',
      key,
      slotId: `${key}-${Date.now()}`,
      slotName,
      createdAt: new Date().toISOString(),
    });
    dispatch({ type: 'setPersistenceMessage', message: `Saved ${slotName} into ${activeWorkspace.name}` });
  }

  function selectBaseline(key: string, slotId: string) {
    dispatch({ type: 'selectBaseline', key, slotId });
  }

  function deleteBaseline(key: string, slotId: string) {
    dispatch({ type: 'deleteBaseline', key, slotId });
  }

  function clearActiveBaseline(key: string) {
    dispatch({ type: 'clearActiveBaseline', key });
  }

  function toggleCompareToLive(key: string) {
    dispatch({ type: 'toggleCompareToLive', key });
  }

  function setBaselineDraftName(key: string, value: string) {
    dispatch({ type: 'setBaselineDraftName', key, value });
  }

  function setWorkspaceDraftName(value: string) {
    dispatch({ type: 'setWorkspaceDraftName', value });
  }

  return {
    activeBaselineSlotIds,
    activeWorkspace,
    baselineDraftNames: state.baselineDraftNames,
    baselineSlotsByKey,
    clearActiveBaseline,
    compareToLiveKeys: state.compareToLiveKeys,
    createWorkspace,
    deleteBaseline,
    deleteWorkspace,
    expandedKeys: state.expandedKeys,
    freezeKey,
    frozenEntries: state.frozenEntries,
    liveEntriesByKey,
    persistenceMessage: state.persistenceMessage,
    pinnedKeys: state.pinnedKeys,
    renameWorkspace,
    saveFrozenToBaseline,
    selectBaseline,
    setBaselineDraftName,
    setWorkspaceDraftName,
    store: state.store,
    switchWorkspace,
    toggleCompareToLive,
    toggleDrawer,
    togglePin,
    workspaceDraftName: state.workspaceDraftName,
    workspaces,
  };
}
