import { Database, FolderTree } from 'lucide-react';
import { CodeBlock, EmptyState, JsonBlock, MutedText, Panel, Row, StatusPill, StatusPillRow } from '../../shared/ui';
import type { BaselineSlot, BaselineWorkspace, HistoryEntry, MultitorStatusInstance, MultitorStatusSnapshot, MultitorVerifyResults } from '../types';

export function latestEntry(entries: HistoryEntry[]): HistoryEntry | null {
  return entries.length > 0 ? entries[entries.length - 1] ?? null : null;
}

export function compareEntries(baseline: HistoryEntry | null, current: HistoryEntry | null): string[] {
  if (!baseline || !current) {
    return [];
  }
  const diffs: string[] = [];
  if (baseline.label !== current.label) {
    diffs.push(`State: ${baseline.label} → ${current.label}`);
  }
  if (baseline.detail !== current.detail) {
    diffs.push(`Detail: ${baseline.detail} → ${current.detail}`);
  }
  if (baseline.timestamp !== current.timestamp) {
    diffs.push(`Timestamp: ${baseline.timestamp} → ${current.timestamp}`);
  }
  return diffs;
}

export function WorkspaceLibraryPanel(props: {
  workspaces: Record<string, BaselineWorkspace>;
  activeWorkspaceId: string;
  workspaceDraftName: string;
  persistenceMessage: string;
  onSwitchWorkspace: (id: string) => void;
  onDraftNameChange: (value: string) => void;
  onCreateWorkspace: () => void;
  onRenameWorkspace: () => void;
  onDeleteWorkspace: () => void;
}) {
  const activeWorkspace = props.workspaces[props.activeWorkspaceId];
  const activeSlotCount = Object.values(activeWorkspace?.baselineSlotsByKey ?? {}).reduce((count, slots) => count + slots.length, 0);

  return (
    <Panel title="Workspace baseline library" subtitle="This keeps the richer workspace-aware baseline UI from the Multi-Tor desktop shell, but stores it locally so IPC does not change.">
      <div className="form-grid two-columns compact-gap">
        <label className="field-label">
          Active workspace
          <select value={props.activeWorkspaceId} onChange={(event) => props.onSwitchWorkspace(event.target.value)}>
            {Object.values(props.workspaces).map((workspace) => {
              const slotCount = Object.values(workspace.baselineSlotsByKey ?? {}).reduce((count, slots) => count + slots.length, 0);
              return <option key={workspace.id} value={workspace.id}>{workspace.name} ({slotCount})</option>;
            })}
          </select>
        </label>
        <label className="field-label">
          New workspace name
          <input value={props.workspaceDraftName} onChange={(event) => props.onDraftNameChange(event.target.value)} placeholder="Client A baselines" />
        </label>
      </div>
      <div className="button-row wrap">
        <button className="secondary-button" onClick={props.onCreateWorkspace}><FolderTree size={16} /> Create workspace</button>
        <button className="secondary-button" onClick={props.onRenameWorkspace}>Rename active</button>
        <button className="secondary-button danger-outline" onClick={props.onDeleteWorkspace}>Delete active</button>
      </div>
      <StatusPillRow>
        <StatusPill tone="neutral">{activeSlotCount} saved slots</StatusPill>
        <StatusPill tone="neutral">{Object.keys(props.workspaces).length} workspace{Object.keys(props.workspaces).length === 1 ? '' : 's'}</StatusPill>
      </StatusPillRow>
      <MutedText>{props.persistenceMessage}</MutedText>
    </Panel>
  );
}

export function HistoryStrip(props: { entries: HistoryEntry[]; onClick: () => void }) {
  if (props.entries.length === 0) {
    return <MutedText>No recent history yet.</MutedText>;
  }
  return (
    <button className="history-strip" onClick={props.onClick} type="button">
      {props.entries.map((entry) => (
        <span key={`${entry.timestamp}-${entry.detail}`} className={`history-dot ${entry.state}`} title={`${entry.label} · ${entry.timestamp}`} />
      ))}
    </button>
  );
}

export function SnapshotList(props: { entries: HistoryEntry[]; emptyLabel: string }) {
  if (props.entries.length === 0) {
    return <MutedText>{props.emptyLabel}</MutedText>;
  }
  return (
    <div className="stack compact-gap">
      {props.entries.map((entry) => (
        <div key={`${entry.timestamp}-${entry.detail}`} className="snapshot-row">
          <StatusPill tone={entry.state === 'up' ? 'ok' : entry.state === 'down' ? 'danger' : 'neutral'}>{entry.label}</StatusPill>
          <MutedText>{entry.timestamp}</MutedText>
          <MutedText mono>{entry.detail}</MutedText>
        </div>
      ))}
    </div>
  );
}

export function InstanceBaselinePanel(props: {
  instance: MultitorStatusInstance;
  liveEntries: HistoryEntry[];
  frozenEntries: HistoryEntry[];
  compareToLive: boolean;
  baselineDraftName: string;
  baselineSlots: BaselineSlot[];
  activeBaselineSlotId: string | null;
  isOpen: boolean;
  isPinned: boolean;
  onToggleDrawer: () => void;
  onTogglePin: () => void;
  onFreeze: () => void;
  onToggleCompareToLive: () => void;
  onClearActiveBaseline: () => void;
  onBaselineNameChange: (value: string) => void;
  onSaveFrozenToBaseline: () => void;
  onSelectBaseline: (slotId: string) => void;
  onDeleteBaseline: (slotId: string) => void;
}) {
  const activeBaselineSlot = props.baselineSlots.find((slot) => slot.id === props.activeBaselineSlotId) ?? null;
  const liveLatest = latestEntry(props.liveEntries);
  const frozenLatest = latestEntry(props.frozenEntries);
  const baselineLatest = latestEntry(activeBaselineSlot?.entries ?? []);
  const compareDetails = compareEntries(props.compareToLive ? frozenLatest : baselineLatest, liveLatest);

  return (
    <div className="instance-card">
      <div className="instance-card-header">
        <div>
          <div className="instance-title-row">
            <strong>{props.instance.name}</strong>
            <StatusPill tone={props.instance.tor.up ? 'ok' : 'danger'}>{props.instance.tor.up ? 'Tor up' : 'Tor down'}</StatusPill>
            <StatusPill tone={!props.instance.privoxy.enabled ? 'neutral' : props.instance.privoxy.up ? 'ok' : 'warn'}>
              {!props.instance.privoxy.enabled ? 'Privoxy disabled' : props.instance.privoxy.up ? 'Privoxy up' : 'Privoxy down'}
            </StatusPill>
          </div>
          <MutedText>SOCKS {props.instance.tor.socksPort} · CTRL {props.instance.tor.controlPort}{props.instance.privoxy.enabled ? ` · HTTP ${props.instance.privoxy.httpPort ?? '—'}` : ''}</MutedText>
        </div>
        <div className="button-row wrap compact-actions">
          <button className="secondary-button" onClick={props.onFreeze}>Freeze</button>
          <button className="secondary-button" onClick={props.onTogglePin}>{props.isPinned ? 'Unpin' : 'Pin'}</button>
          <button className="secondary-button" onClick={props.onToggleDrawer}>{props.isOpen ? 'Hide history' : 'Show history'}</button>
        </div>
      </div>

      <HistoryStrip entries={props.liveEntries} onClick={props.onToggleDrawer} />

      {props.isOpen ? (
        <div className="drawer-card">
          <div className="button-row wrap compact-actions">
            <button className="secondary-button" onClick={props.onToggleCompareToLive}>
              {props.compareToLive ? 'Hide live compare' : 'Compare to live'}
            </button>
            {activeBaselineSlot ? (
              <button className="secondary-button" onClick={props.onClearActiveBaseline}>Clear active baseline</button>
            ) : null}
          </div>

          <div className="comparison-blocks">
            <div className="subpanel">
              <div className="subpanel-title">Frozen snapshot</div>
              <SnapshotList entries={props.frozenEntries} emptyLabel="No frozen snapshot yet." />
            </div>
            <div className="subpanel">
              <div className="subpanel-title">Live snapshot</div>
              <SnapshotList entries={props.liveEntries} emptyLabel="No live history yet." />
            </div>
          </div>

          {compareDetails.length > 0 ? (
            <div className="tag-list">
              {compareDetails.map((detail) => <span key={detail} className="tag success">{detail}</span>)}
            </div>
          ) : null}

          <div className="form-grid two-columns compact-gap">
            <label className="field-label">
              Baseline name
              <input value={props.baselineDraftName} onChange={(event) => props.onBaselineNameChange(event.target.value)} placeholder="Morning healthy state" />
            </label>
            <div className="field-label">
              Save frozen drawer
              <button className="primary-button" onClick={props.onSaveFrozenToBaseline}>
                <Database size={16} /> Save baseline slot
              </button>
            </div>
          </div>

          {props.baselineSlots.length > 0 ? (
            <div className="stack">
              {props.baselineSlots.map((slot) => (
                <div key={slot.id} className="list-card align-start">
                  <div>
                    <strong>{slot.name}</strong>
                    <MutedText>{slot.createdAt}</MutedText>
                  </div>
                  <div className="button-row wrap compact-actions">
                    <button className="secondary-button" onClick={() => props.onSelectBaseline(slot.id)}>{props.activeBaselineSlotId === slot.id ? 'Active' : 'Make active'}</button>
                    <button className="secondary-button danger-outline" onClick={() => props.onDeleteBaseline(slot.id)}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState>No named baselines saved for this instance yet.</EmptyState>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function WorkspacesPreviewPanel(props: { activeWorkspace: BaselineWorkspace; lastEnvelopeJson: string }) {
  return (
    <>
      <Panel title="Workspace JSON preview">
        <JsonBlock value={props.activeWorkspace} />
      </Panel>
      <Panel title="Last command envelope">
        <CodeBlock value={props.lastEnvelopeJson} />
      </Panel>
    </>
  );
}
