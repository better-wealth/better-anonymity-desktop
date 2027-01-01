import { RefreshCw } from 'lucide-react';
import { BackendErrorCallout, EmptyState, Panel, Row, StatusPill } from '../../shared/ui';
import type { HaproxyStatsResult } from '../../../../electron/backend/core/ipc-contract';
import { issueFromHelperResult } from '../../shared/backend-issues';
import type { MultitorConfiguratorState } from '../configurator';
import type { MultitorStatusSnapshot } from '../types';

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let amount = value;
  let index = 0;
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024;
    index += 1;
  }
  return `${amount.toFixed(amount >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

export function HaproxyStatsRichPanel(props: {
  statusSnapshot: MultitorStatusSnapshot | null;
  config: MultitorConfiguratorState;
  stats: HaproxyStatsResult | null;
  onRefresh: () => void;
}) {
  const rows = props.stats?.backends ?? [];
  const summary = props.stats?.summary;
  return (
    <div className="content-grid two-up compact-grid">
      <Panel title="HAProxy backend status" subtitle="Live load balancer statistics from the HAProxy stats endpoint." actions={<button className="secondary-button" onClick={props.onRefresh}><RefreshCw size={16} /> Refresh stats</button>}>
        <BackendErrorCallout issue={issueFromHelperResult(props.stats)} />
        {rows.length > 0 ? (
          <div className="stats-table-wrap">
            <table className="stats-table">
              <thead>
                <tr><th>Backend</th><th>Status</th><th>Sessions</th><th>Bytes In</th><th>Bytes Out</th><th>Last Change</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.proxyName}:${row.backendName}`}>
                    <td>{row.backendName}</td>
                    <td><StatusPill tone={/UP|OPEN|no check/i.test(row.status) ? 'ok' : 'danger'}>{row.status}</StatusPill></td>
                    <td>{row.sessions}</td>
                    <td>{formatBytes(row.bytesIn)}</td>
                    <td>{formatBytes(row.bytesOut)}</td>
                    <td>{row.lastChangeSeconds === null ? '—' : `${row.lastChangeSeconds}s ago`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState>No HAProxy backend rows yet.</EmptyState>}
      </Panel>
      <Panel title="Global stats">
        <Row label="Stats port" value={String(props.config.haproxyStatsPort)} />
        <Row label="Stats URI" value="/haproxy?stats;csv" mono />
        <Row label="Credentials" value={`${props.config.haproxyStatsUser}:${props.config.haproxyStatsPass}`} mono />
        <Row label="Total sessions" value={String(summary?.totalSessions ?? 0)} />
        <Row label="Bytes in" value={formatBytes(summary?.totalBytesIn ?? 0)} />
        <Row label="Bytes out" value={formatBytes(summary?.totalBytesOut ?? 0)} />
        <Row label="Healthy backends" value={summary ? `${summary.healthyBackends}/${summary.totalBackends}` : '—'} />
      </Panel>
    </div>
  );
}
