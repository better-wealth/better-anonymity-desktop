import type { BackendEngine } from '../../../../electron/backend/core/ipc-contract';
import { DEFAULT_MULTITOR_CONFIG, type MultitorConfiguratorState } from '../config/state';
import { createEmptyWorkspace, DEFAULT_WORKSPACE_ID } from '../storage';
import type { BaselineStore, BaselineWorkspace, HistoryEntry } from '../types';
import type { MultitorTabId } from '../hooks/useMultitorTabs';
import type { MultitorFeatureAction, MultitorWorkspaceAction } from './actions';

export interface MultitorFeatureState {
  tab: MultitorTabId;
  engine: BackendEngine;
  selectedInstance: string;
  configState: MultitorConfiguratorState;
}

export interface MultitorWorkspaceState {
  expandedKeys: Record<string, boolean>;
  pinnedKeys: Record<string, boolean>;
  frozenEntries: Record<string, HistoryEntry[]>;
  compareToLiveKeys: Record<string, boolean>;
  baselineDraftNames: Record<string, string>;
  workspaceDraftName: string;
  persistenceMessage: string;
  store: BaselineStore;
}

export function createInitialMultitorFeatureState(): MultitorFeatureState {
  return {
    tab: 'dashboard',
    engine: 'python',
    selectedInstance: '',
    configState: DEFAULT_MULTITOR_CONFIG,
  };
}

export function createInitialMultitorWorkspaceState(store: BaselineStore): MultitorWorkspaceState {
  return {
    expandedKeys: {},
    pinnedKeys: {},
    frozenEntries: {},
    compareToLiveKeys: {},
    baselineDraftNames: {},
    workspaceDraftName: '',
    persistenceMessage: 'Workspace baseline storage ready.',
    store,
  };
}

export function multitorFeatureReducer(state: MultitorFeatureState, action: MultitorFeatureAction): MultitorFeatureState {
  switch (action.type) {
    case 'setTab':
      return {
        ...state,
        tab: action.tab,
      };
    case 'setEngine':
      return {
        ...state,
        engine: action.engine,
      };
    case 'setSelectedInstance':
      return {
        ...state,
        selectedInstance: action.selectedInstance,
      };
    case 'setConfigState':
      return {
        ...state,
        configState: typeof action.update === 'function' ? action.update(state.configState) : action.update,
      };
    default:
      return state;
  }
}

function touchWorkspace(workspace: BaselineWorkspace): BaselineWorkspace {
  return {
    ...workspace,
    updatedAt: new Date().toISOString(),
  };
}

function withUpdatedStore(store: BaselineStore, updater: (current: BaselineStore) => BaselineStore): BaselineStore {
  return {
    ...updater(store),
    updatedAt: new Date().toISOString(),
  };
}

function updateActiveWorkspace(store: BaselineStore, updater: (workspace: BaselineWorkspace) => BaselineWorkspace): BaselineStore {
  return withUpdatedStore(store, (current) => {
    const activeWorkspace = current.workspaces[current.activeWorkspaceId] ?? createEmptyWorkspace(current.activeWorkspaceId, current.activeWorkspaceId);
    return {
      ...current,
      workspaces: {
        ...current.workspaces,
        [current.activeWorkspaceId]: touchWorkspace(updater(activeWorkspace)),
      },
    };
  });
}

export function multitorWorkspaceReducer(state: MultitorWorkspaceState, action: MultitorWorkspaceAction): MultitorWorkspaceState {
  switch (action.type) {
    case 'toggleDrawer':
      return {
        ...state,
        expandedKeys: {
          ...state.expandedKeys,
          [action.key]: !state.expandedKeys[action.key],
        },
      };
    case 'togglePin':
      return {
        ...state,
        pinnedKeys: {
          ...state.pinnedKeys,
          [action.key]: !state.pinnedKeys[action.key],
        },
      };
    case 'freezeKey':
      return {
        ...state,
        frozenEntries: {
          ...state.frozenEntries,
          [action.key]: action.entries,
        },
        expandedKeys: {
          ...state.expandedKeys,
          [action.key]: true,
        },
      };
    case 'switchWorkspace':
      return {
        ...state,
        store: withUpdatedStore(state.store, (current) => ({
          ...current,
          activeWorkspaceId: action.id,
        })),
      };
    case 'setWorkspaceDraftName':
      return {
        ...state,
        workspaceDraftName: action.value,
      };
    case 'createWorkspace':
      return {
        ...state,
        workspaceDraftName: '',
        store: withUpdatedStore(state.store, (current) => ({
          ...current,
          activeWorkspaceId: action.id,
          workspaces: {
            ...current.workspaces,
            [action.id]: createEmptyWorkspace(action.id, action.name),
          },
        })),
      };
    case 'renameActiveWorkspace':
      return {
        ...state,
        store: updateActiveWorkspace(state.store, (workspace) => ({
          ...workspace,
          name: action.name,
        })),
      };
    case 'deleteActiveWorkspace': {
      return {
        ...state,
        store: withUpdatedStore(state.store, (current) => {
          const workspaces = { ...current.workspaces };
          delete workspaces[current.activeWorkspaceId];
          return {
            ...current,
            activeWorkspaceId: action.nextActiveWorkspaceId || DEFAULT_WORKSPACE_ID,
            workspaces,
          };
        }),
      };
    }
    case 'saveFrozenToBaseline':
      return {
        ...state,
        baselineDraftNames: {
          ...state.baselineDraftNames,
          [action.key]: '',
        },
        store: updateActiveWorkspace(state.store, (workspace) => ({
          ...workspace,
          baselineSlotsByKey: {
            ...workspace.baselineSlotsByKey,
            [action.key]: [
              ...(workspace.baselineSlotsByKey[action.key] ?? []),
              {
                id: action.slotId,
                name: action.slotName,
                createdAt: action.createdAt,
                entries: state.frozenEntries[action.key] ?? [],
              },
            ].slice(-6),
          },
          activeBaselineSlotIds: {
            ...workspace.activeBaselineSlotIds,
            [action.key]: action.slotId,
          },
        })),
      };
    case 'selectBaseline':
      return {
        ...state,
        store: updateActiveWorkspace(state.store, (workspace) => ({
          ...workspace,
          activeBaselineSlotIds: {
            ...workspace.activeBaselineSlotIds,
            [action.key]: action.slotId,
          },
        })),
      };
    case 'deleteBaseline':
      return {
        ...state,
        store: updateActiveWorkspace(state.store, (workspace) => {
          const nextSlots = (workspace.baselineSlotsByKey[action.key] ?? []).filter((slot) => slot.id !== action.slotId);
          return {
            ...workspace,
            baselineSlotsByKey: {
              ...workspace.baselineSlotsByKey,
              [action.key]: nextSlots,
            },
            activeBaselineSlotIds: {
              ...workspace.activeBaselineSlotIds,
              [action.key]: workspace.activeBaselineSlotIds[action.key] === action.slotId ? null : workspace.activeBaselineSlotIds[action.key] ?? null,
            },
          };
        }),
      };
    case 'clearActiveBaseline':
      return {
        ...state,
        store: updateActiveWorkspace(state.store, (workspace) => ({
          ...workspace,
          activeBaselineSlotIds: {
            ...workspace.activeBaselineSlotIds,
            [action.key]: null,
          },
        })),
      };
    case 'toggleCompareToLive':
      return {
        ...state,
        compareToLiveKeys: {
          ...state.compareToLiveKeys,
          [action.key]: !state.compareToLiveKeys[action.key],
        },
      };
    case 'setBaselineDraftName':
      return {
        ...state,
        baselineDraftNames: {
          ...state.baselineDraftNames,
          [action.key]: action.value,
        },
      };
    case 'setPersistenceMessage':
      return {
        ...state,
        persistenceMessage: action.message,
      };
    case 'replaceStore':
      return {
        ...state,
        store: action.store,
      };
    default:
      return state;
  }
}
