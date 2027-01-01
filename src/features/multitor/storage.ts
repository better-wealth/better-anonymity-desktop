import type { BaselineSlot, BaselineStore, BaselineWorkspace, HistoryEntry } from './types';

const STORAGE_KEY = 'macos-privacy-suite.multitor.baselines.v1';
export const DEFAULT_WORKSPACE_ID = 'default';
export const DEFAULT_WORKSPACE_NAME = 'Default workspace';

export function createEmptyWorkspace(id = DEFAULT_WORKSPACE_ID, name = DEFAULT_WORKSPACE_NAME): BaselineWorkspace {
  return {
    id,
    name,
    updatedAt: new Date().toISOString(),
    baselineSlotsByKey: {},
    activeBaselineSlotIds: {},
  };
}

export function defaultStore(): BaselineStore {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    workspaces: {
      [DEFAULT_WORKSPACE_ID]: createEmptyWorkspace(),
    },
  };
}

function normalizeEntry(input: unknown, fallbackKey: string, index: number): HistoryEntry {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const state = source.state === 'up' || source.state === 'down' || source.state === 'disabled' ? source.state : 'disabled';
  return {
    key: typeof source.key === 'string' && source.key ? source.key : `${fallbackKey}-${index}`,
    timestamp: typeof source.timestamp === 'string' ? source.timestamp : '',
    label: typeof source.label === 'string' ? source.label : '',
    detail: typeof source.detail === 'string' ? source.detail : '',
    state,
  };
}

function normalizeSlot(input: unknown, fallbackKey: string, index: number): BaselineSlot {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const entries = Array.isArray(source.entries) ? source.entries.map((entry, entryIndex) => normalizeEntry(entry, fallbackKey, entryIndex)) : [];
  return {
    id: typeof source.id === 'string' && source.id ? source.id : `${fallbackKey}-${index}-${Date.now()}`,
    name: typeof source.name === 'string' && source.name ? source.name : `Baseline ${index + 1}`,
    createdAt: typeof source.createdAt === 'string' && source.createdAt ? source.createdAt : new Date().toISOString(),
    entries,
  };
}

function normalizeWorkspace(workspaceId: string, input: unknown): BaselineWorkspace {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const baselineSlotsByKeySource = source.baselineSlotsByKey && typeof source.baselineSlotsByKey === 'object'
    ? source.baselineSlotsByKey as Record<string, unknown>
    : {};
  const activeBaselineSlotIdsSource = source.activeBaselineSlotIds && typeof source.activeBaselineSlotIds === 'object'
    ? source.activeBaselineSlotIds as Record<string, unknown>
    : {};

  const baselineSlotsByKey: Record<string, BaselineSlot[]> = {};
  for (const [key, value] of Object.entries(baselineSlotsByKeySource)) {
    if (!Array.isArray(value)) {
      continue;
    }
    baselineSlotsByKey[key] = value.map((slot, index) => normalizeSlot(slot, key, index)).slice(-6);
  }

  const activeBaselineSlotIds: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(activeBaselineSlotIdsSource)) {
    activeBaselineSlotIds[key] = typeof value === 'string' ? value : null;
  }

  return {
    id: workspaceId,
    name: typeof source.name === 'string' && source.name ? source.name : workspaceId === DEFAULT_WORKSPACE_ID ? DEFAULT_WORKSPACE_NAME : `Workspace ${workspaceId}`,
    updatedAt: typeof source.updatedAt === 'string' && source.updatedAt ? source.updatedAt : new Date().toISOString(),
    baselineSlotsByKey,
    activeBaselineSlotIds,
  };
}

export function normalizeStore(input: unknown): BaselineStore {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const workspacesSource = source.workspaces && typeof source.workspaces === 'object'
    ? source.workspaces as Record<string, unknown>
    : {};

  const workspaces: Record<string, BaselineWorkspace> = {};
  for (const [workspaceId, value] of Object.entries(workspacesSource)) {
    workspaces[workspaceId] = normalizeWorkspace(workspaceId, value);
  }

  if (Object.keys(workspaces).length === 0) {
    workspaces[DEFAULT_WORKSPACE_ID] = createEmptyWorkspace();
  }

  const activeWorkspaceId = typeof source.activeWorkspaceId === 'string' && workspaces[source.activeWorkspaceId]
    ? source.activeWorkspaceId
    : Object.keys(workspaces)[0] ?? DEFAULT_WORKSPACE_ID;

  return {
    version: 1,
    updatedAt: typeof source.updatedAt === 'string' && source.updatedAt ? source.updatedAt : new Date().toISOString(),
    activeWorkspaceId,
    workspaces,
  };
}

export function loadBaselineStore(): BaselineStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeStore(JSON.parse(raw)) : defaultStore();
  } catch {
    return defaultStore();
  }
}

export function saveBaselineStore(store: BaselineStore): void {
  const payload: BaselineStore = {
    ...store,
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}
