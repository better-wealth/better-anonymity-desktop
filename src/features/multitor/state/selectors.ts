import type { MultitorStatusSnapshot } from '../types';
import { createEmptyWorkspace } from '../storage';
import type { HistoryEntry } from '../types';
import type { MultitorFeatureState, MultitorWorkspaceState } from './reducer';

export function selectMultitorInstanceArgs(state: Pick<MultitorFeatureState, 'selectedInstance'>): string[] | undefined {
  const selected = state.selectedInstance.trim();
  return selected ? ['-i', selected] : undefined;
}

export function selectActiveWorkspace(state: Pick<MultitorWorkspaceState, 'store'>) {
  return state.store.workspaces[state.store.activeWorkspaceId] ?? createEmptyWorkspace(state.store.activeWorkspaceId, state.store.activeWorkspaceId);
}

export function selectBaselineSlotsByKey(state: Pick<MultitorWorkspaceState, 'store'>) {
  return selectActiveWorkspace(state).baselineSlotsByKey ?? {};
}

export function selectActiveBaselineSlotIds(state: Pick<MultitorWorkspaceState, 'store'>) {
  return selectActiveWorkspace(state).activeBaselineSlotIds ?? {};
}

export function selectWorkspaceNames(state: Pick<MultitorWorkspaceState, 'store'>): string[] {
  return Object.values(state.store.workspaces)
    .map((workspace) => workspace.name)
    .sort((left, right) => left.localeCompare(right));
}

function entryFromSnapshot(snapshot: MultitorStatusSnapshot, instanceName: string): HistoryEntry | null {
  const instance = snapshot.instances.find((item) => item.name === instanceName);
  if (!instance) {
    return null;
  }
  const privoxyState = instance.privoxy.enabled ? (instance.privoxy.up ? 'up' : 'down') : 'off';
  return {
    key: instance.name,
    timestamp: snapshot.timestamp,
    label: `${instance.name} · ${instance.role ?? 'exit'}`,
    detail: [
      instance.tor.up ? 'Tor up' : 'Tor down',
      `SOCKS ${instance.tor.socksPort}`,
      `CTRL ${instance.tor.controlPort}`,
      instance.privoxy.enabled ? `HTTP ${instance.privoxy.httpPort ?? '—'} (${privoxyState})` : 'Privoxy disabled',
      instance.dns.enabled ? `DNS ${instance.dns.port ?? '—'}` : 'DNS off',
    ].join(' · '),
    state: instance.tor.up ? 'up' : 'down',
  };
}

export function selectLiveEntriesByKey(statusSnapshot: MultitorStatusSnapshot | null, statusHistory: MultitorStatusSnapshot[]): Record<string, HistoryEntry[]> {
  if (!statusSnapshot || statusHistory.length === 0) {
    return {};
  }

  const names = new Set(statusHistory.flatMap((snapshot) => snapshot.instances.map((instance) => instance.name)));
  const byKey: Record<string, HistoryEntry[]> = {};

  for (const name of names) {
    byKey[name] = statusHistory
      .map((snapshot) => entryFromSnapshot(snapshot, name))
      .filter((entry): entry is HistoryEntry => Boolean(entry));
  }

  return byKey;
}
