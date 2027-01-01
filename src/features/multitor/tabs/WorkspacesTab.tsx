import { prettyJson } from '../../shared/encoding';
import { EmptyState, Panel } from '../../shared/ui';
import { InstanceBaselinePanel, WorkspaceLibraryPanel, WorkspacesPreviewPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function WorkspacesTab(props: MultitorTabViewProps) {
  return (
    <div className="content-grid gap-top">
      <div className="content-grid two-up compact-grid">
        <WorkspaceLibraryPanel
          workspaces={props.workspaces.workspaces}
          activeWorkspaceId={props.workspaces.store.activeWorkspaceId}
          workspaceDraftName={props.workspaces.workspaceDraftName}
          persistenceMessage={props.workspaces.persistenceMessage}
          onSwitchWorkspace={props.workspaces.switchWorkspace}
          onDraftNameChange={props.workspaces.setWorkspaceDraftName}
          onCreateWorkspace={props.workspaces.createWorkspace}
          onRenameWorkspace={props.workspaces.renameWorkspace}
          onDeleteWorkspace={props.workspaces.deleteWorkspace}
        />
        <WorkspacesPreviewPanel
          activeWorkspace={props.workspaces.activeWorkspace}
          lastEnvelopeJson={props.dashboard.lastEnvelope ? prettyJson(props.dashboard.lastEnvelope) : '// No command envelope yet'}
        />
      </div>
      <Panel title="Per-instance baseline drawers" subtitle="Baseline libraries, frozen snapshots, and comparison drawers from the original desktop repo.">
        {props.dashboard.activeInstances.length > 0 ? (
          <div className="stack">
            {props.dashboard.activeInstances.map((instance) => {
              const key = instance.name;
              const liveEntries = props.workspaces.liveEntriesByKey[key] ?? [];
              const isOpen = props.workspaces.expandedKeys[key] || props.workspaces.pinnedKeys[key];

              return (
                <InstanceBaselinePanel
                  key={key}
                  instance={instance}
                  liveEntries={liveEntries}
                  frozenEntries={props.workspaces.frozenEntries[key] ?? []}
                  compareToLive={Boolean(props.workspaces.compareToLiveKeys[key])}
                  baselineDraftName={props.workspaces.baselineDraftNames[key] ?? ''}
                  baselineSlots={props.workspaces.baselineSlotsByKey[key] ?? []}
                  activeBaselineSlotId={props.workspaces.activeBaselineSlotIds[key] ?? null}
                  isOpen={Boolean(isOpen)}
                  isPinned={Boolean(props.workspaces.pinnedKeys[key])}
                  onToggleDrawer={() => props.workspaces.toggleDrawer(key)}
                  onTogglePin={() => props.workspaces.togglePin(key)}
                  onFreeze={() => props.workspaces.freezeKey(key)}
                  onToggleCompareToLive={() => props.workspaces.toggleCompareToLive(key)}
                  onClearActiveBaseline={() => props.workspaces.clearActiveBaseline(key)}
                  onBaselineNameChange={(value) => props.workspaces.setBaselineDraftName(key, value)}
                  onSaveFrozenToBaseline={() => props.workspaces.saveFrozenToBaseline(key)}
                  onSelectBaseline={(slotId) => props.workspaces.selectBaseline(key, slotId)}
                  onDeleteBaseline={(slotId) => props.workspaces.deleteBaseline(key, slotId)}
                />
              );
            })}
          </div>
        ) : (
          <EmptyState>No instances in the latest status snapshot.</EmptyState>
        )}
      </Panel>
    </div>
  );
}
