import { multitorInitCommand } from '../commands';
import { ClusterSummaryPanel, DashboardOverviewPanel, VerifyResultsPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function DashboardTab(props: MultitorTabViewProps) {
  return (
    <div className="content-grid gap-top">
      <DashboardOverviewPanel
        statusSnapshot={props.dashboard.statusSnapshot}
        config={props.configState}
        interfaces={props.dashboard.networkSnapshot?.interfaces ?? []}
        detectedDefaultInterface={props.dashboard.networkSnapshot?.detectedDefault ?? null}
        connectionTests={props.dashboard.connectionTests}
        onStart={() => void props.dashboard.runRequest(multitorInitCommand(props.configState.instances, props.engine, false))}
        onNewIdentity={() => void props.dashboard.runCommand('new-id')}
        onRefreshCircuits={() => void props.dashboard.runCommand('status')}
        onAutoDetectInterface={() => void props.dashboard.autoDetectInterface()}
        onRunConnectionTest={() => void props.dashboard.runConnectionTests()}
        onSelectInterface={(name) => props.configurator.setConfigText('interfaceName', name)}
        onSetInstanceCount={(value) => props.configurator.setConfigNumber('instances', value)}
        onToggleLaunchd={(value) => props.configurator.setConfigBoolean('useLaunchd', value)}
        onToggleKillSwitch={(value) => props.configurator.setConfigBoolean('enableKillSwitch', value)}
      />
      <div className="content-grid two-up compact-grid">
        <ClusterSummaryPanel statusSnapshot={props.dashboard.statusSnapshot} />
        <VerifyResultsPanel verifyResults={props.dashboard.verifyResults} />
      </div>
    </div>
  );
}
