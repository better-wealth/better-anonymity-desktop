import { InstallGuideStepsPanel, InstallPanel, WorkspaceLibraryPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function InstallTab(props: MultitorTabViewProps) {
  return (
    <div className="content-grid gap-top">
      <InstallGuideStepsPanel
        backendInfo={props.install.backendInfo ?? undefined}
        installIssue={props.install.installIssue ?? props.dashboard.backendIssue}
        onCheckInstallation={() => void props.install.refreshInstallCheck()}
        lastCheckedAt={props.install.installCheckedAt || undefined}
      />
      <div className="content-grid two-up compact-grid">
        <InstallPanel
          platform={props.appInfo?.platform || 'Unknown'}
          available={Boolean(props.install.backendInfo?.available)}
          preferredEngine={props.install.backendInfo?.engine || 'Unknown'}
          primaryPath={props.install.backendInfo?.paths.primary || 'Unknown'}
          backendStatus={props.install.backendInfo?.status}
          backendNotes={props.install.backendInfo?.notes}
          backendDependencies={props.install.backendInfo?.dependencies}
        />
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
      </div>
    </div>
  );
}
