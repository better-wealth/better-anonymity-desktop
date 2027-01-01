import { LogViewerRichPanel, LogsToolsPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function LogsTab(props: MultitorTabViewProps) {
  return (
    <div className="content-grid gap-top">
      <LogViewerRichPanel logOutput={props.dashboard.logOutput} />
      <LogsToolsPanel
        logOutput={props.dashboard.logOutput}
        statusStreaming={props.dashboard.statusStream.streaming}
        statusStreamId={props.dashboard.statusStream.sessionId}
        backendPath={props.install.backendInfo?.paths.primary || 'Unknown'}
        onToggleStatusStreaming={() => props.dashboard.setStatusStreaming(!props.dashboard.statusStreaming)}
        onRefreshLogs={() => void props.dashboard.runCommand('logs')}
        onStopSession={() => {
          props.dashboard.setStatusStreaming(false);
          void props.dashboard.statusStream.stop();
        }}
      />
    </div>
  );
}
