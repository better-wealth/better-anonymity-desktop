import type { SetStateAction } from 'react';
import type { BackendEngine } from '../../../../electron/backend/core/ipc-contract';
import type { MultitorConfiguratorState } from '../config/state';
import type { BaselineStore, HistoryEntry } from '../types';
import type { MultitorTabId } from '../hooks/useMultitorTabs';

export type MultitorFeatureAction =
  | { type: 'setTab'; tab: MultitorTabId }
  | { type: 'setEngine'; engine: BackendEngine }
  | { type: 'setSelectedInstance'; selectedInstance: string }
  | { type: 'setConfigState'; update: SetStateAction<MultitorConfiguratorState> };

export type MultitorWorkspaceAction =
  | { type: 'toggleDrawer'; key: string }
  | { type: 'togglePin'; key: string }
  | { type: 'freezeKey'; key: string; entries: HistoryEntry[] }
  | { type: 'switchWorkspace'; id: string }
  | { type: 'setWorkspaceDraftName'; value: string }
  | { type: 'createWorkspace'; id: string; name: string }
  | { type: 'renameActiveWorkspace'; name: string }
  | { type: 'deleteActiveWorkspace'; nextActiveWorkspaceId: string }
  | { type: 'saveFrozenToBaseline'; key: string; slotId: string; slotName: string; createdAt: string }
  | { type: 'selectBaseline'; key: string; slotId: string }
  | { type: 'deleteBaseline'; key: string; slotId: string }
  | { type: 'clearActiveBaseline'; key: string }
  | { type: 'toggleCompareToLive'; key: string }
  | { type: 'setBaselineDraftName'; key: string; value: string }
  | { type: 'setPersistenceMessage'; message: string }
  | { type: 'replaceStore'; store: BaselineStore };
