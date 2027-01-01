import type { Dispatch, SetStateAction } from 'react';
import type { AppInfo, BackendEngine } from '../../../../electron/backend/core/ipc-contract';
import type { MultitorConfiguratorState } from '../config/state';
import { useMultitorConfigurator } from '../hooks/useMultitorConfigurator';
import { useMultitorDashboard } from '../hooks/useMultitorDashboard';
import { useMultitorInstall } from '../hooks/useMultitorInstall';
import type { MultitorTabId } from '../hooks/useMultitorTabs';
import { useMultitorWorkspaces } from '../hooks/useMultitorWorkspaces';

export type MultitorDashboardController = ReturnType<typeof useMultitorDashboard>;
export type MultitorConfiguratorController = ReturnType<typeof useMultitorConfigurator>;
export type MultitorInstallController = ReturnType<typeof useMultitorInstall>;
export type MultitorWorkspaceController = ReturnType<typeof useMultitorWorkspaces>;

export interface MultitorTabViewProps {
  appInfo: AppInfo | null;
  configState: MultitorConfiguratorState;
  dashboard: MultitorDashboardController;
  configurator: MultitorConfiguratorController;
  install: MultitorInstallController;
  setConfigState: Dispatch<SetStateAction<MultitorConfiguratorState>>;
  workspaces: MultitorWorkspaceController;
  engine: BackendEngine;
}

export interface MultitorTabContentProps extends MultitorTabViewProps {
  tab: MultitorTabId;
}
