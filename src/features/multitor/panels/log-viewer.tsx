import { Pause, Play, RefreshCw, Search, Square } from 'lucide-react';
import { EventLogList, LogBlock, MutedText, Panel, Row, StatusPill } from '../../shared/ui';

export function LogsToolsPanel(props: {
  logOutput: string;
  statusStreaming: boolean;
  statusStreamId: string | null;
  backendPath: string;
  onToggleStatusStreaming: () => void;
  onRefreshLogs: () => void;
  onStopSession: () => void;
}) {
  return (
    <>
      <Panel title="Latest log output">
        <LogBlock value={props.logOutput} />
      </Panel>
      <Panel title="Status stream controls">
        <div className="button-row wrap">
          <button className="secondary-button" onClick={props.onToggleStatusStreaming}>
            {props.statusStreaming ? <Pause size={16} /> : <Play size={16} />}
            {props.statusStreaming ? 'Pause status stream' : 'Resume status stream'}
          </button>
          <button className="secondary-button" onClick={props.onRefreshLogs}>
            <RefreshCw size={16} /> Refresh logs
          </button>
          {props.statusStreamId ? (
            <button className="secondary-button danger-outline" onClick={props.onStopSession}>
              <Square size={16} /> Stop current session
            </button>
          ) : null}
        </div>
        <Row label="Current session" value={props.statusStreamId || 'None'} mono />
        <Row label="Backend path" value={props.backendPath || 'Unknown'} mono />
      </Panel>
    </>
  );
}

export function LogViewerRichPanel(props: {
  logOutput: string;
}) {
  const entries = props.logOutput.split(/\n+/).filter(Boolean);
  return (
    <Panel title="Tor log viewer" subtitle="Search/filter style log viewer panel based on the original screenshots.">
      <div className="list-card compact-search-row"><Search size={16} /><MutedText>Search logs…</MutedText><StatusPill tone="neutral">ALL</StatusPill><StatusPill tone="warn">WARN</StatusPill><StatusPill tone="danger">ERR</StatusPill></div>
      <EventLogList entries={entries.map((entry, index) => ({ key: String(index), line: entry }))} emptyLabel="No log output yet." className="tall light-log-viewer" />
    </Panel>
  );
}
