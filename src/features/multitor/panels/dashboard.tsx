import type { ReactNode } from 'react';
import { Activity, CheckCircle2, Copy, Database, FolderTree, Globe, Play, RefreshCw, Router, Shield, Trash2 } from 'lucide-react';
import { BackendErrorCallout, EmptyState, Panel, Row, StatusPill } from '../../shared/ui';
import type { BackendIssue } from '../../shared/backend-issues';
import type { NetworkInterfaceInfo, ProxyTestResult } from '../../../../electron/backend/core/ipc-contract';
import type { MultitorConfiguratorState } from '../configurator';
import type { MultitorStatusSnapshot, MultitorVerifyResults } from '../types';

function MetricCard(props: { title: string; value: string; icon: ReactNode }) {
  return (
    <div className="metric-card">
      <div className="metric-title">{props.icon}{props.title}</div>
      <div className="metric-value">{props.value}</div>
    </div>
  );
}

export function RuntimeControlsPanel(props: {
  engine: 'python' | 'bash';
  setEngine: (engine: 'python' | 'bash') => void;
  count: string;
  setCount: (value: string) => void;
  selectedInstance: string;
  setSelectedInstance: (value: string) => void;
  statusSnapshot: MultitorStatusSnapshot | null;
  statusStreaming: boolean;
  backendIssue: BackendIssue | null;
  busy: boolean;
  onInit: () => void;
  onRefreshStatus: () => void;
  onVerify: () => void;
  onNewId: () => void;
  onLogs: () => void;
  onKill: () => void;
}) {
  return (
    <Panel title="Runtime controls" subtitle="Real Multi-Tor renderer controls now live in src/features/multitor while the IPC bridge stays unchanged.">
      <div className="metric-grid">
        <MetricCard title="Engine" value={props.engine} icon={<Router size={16} />} />
        <MetricCard title="Instances" value={`${props.statusSnapshot?.summary.instanceCount ?? 0}`} icon={<Database size={16} />} />
        <MetricCard title="Healthy" value={props.statusSnapshot?.summary.healthy ? 'Yes' : 'No'} icon={<Shield size={16} />} />
        <MetricCard title="Status stream" value={props.statusStreaming ? 'Running' : 'Paused'} icon={<Activity size={16} />} />
      </div>
      <BackendErrorCallout issue={props.backendIssue} />
      <div className="form-grid two-columns">
        <label className="field-label">
          Engine
          <select value={props.engine} onChange={(event) => props.setEngine(event.target.value as 'python' | 'bash')}>
            <option value="python">python</option>
            <option value="bash">bash</option>
          </select>
        </label>
        <label className="field-label">
          Instance selector
          <input value={props.selectedInstance} onChange={(event) => props.setSelectedInstance(event.target.value)} placeholder="tor1 or 1" />
        </label>
        <label className="field-label">
          Init count
          <input value={props.count} onChange={(event) => props.setCount(event.target.value)} />
        </label>
      </div>
      <div className="button-grid three-up-buttons">
        <button className="primary-button" onClick={props.onInit} disabled={props.busy}>
          <Play size={16} /> Init stack
        </button>
        <button className="secondary-button" onClick={props.onRefreshStatus} disabled={props.busy}>
          <RefreshCw size={16} /> Refresh status
        </button>
        <button className="secondary-button" onClick={props.onVerify} disabled={props.busy}>
          <CheckCircle2 size={16} /> Verify egress
        </button>
        <button className="secondary-button" onClick={props.onNewId} disabled={props.busy}>
          <Copy size={16} /> New identity
        </button>
        <button className="secondary-button" onClick={props.onLogs} disabled={props.busy}>
          <FolderTree size={16} /> Fetch logs
        </button>
        <button className="secondary-button danger-outline" onClick={props.onKill} disabled={props.busy}>
          <Trash2 size={16} /> Kill stack
        </button>
      </div>
    </Panel>
  );
}

export function ClusterSummaryPanel(props: { statusSnapshot: MultitorStatusSnapshot | null }) {
  return (
    <Panel title="Cluster summary">
      {props.statusSnapshot ? (
        <>
          <div className="pill-row">
            <StatusPill tone={props.statusSnapshot.summary.healthy ? 'ok' : 'danger'}>{props.statusSnapshot.summary.healthy ? 'Healthy' : 'Issues present'}</StatusPill>
            <StatusPill tone="neutral">{props.statusSnapshot.summary.torUpCount}/{props.statusSnapshot.summary.instanceCount} Tor up</StatusPill>
            <StatusPill tone="neutral">{props.statusSnapshot.summary.privoxyUpCount}/{props.statusSnapshot.summary.privoxyEnabledCount} Privoxy up</StatusPill>
          </div>
          <Row label="Base dir" value={props.statusSnapshot.baseDir} mono />
          <Row label="Default target" value={props.statusSnapshot.policy.defaultTarget ? `${props.statusSnapshot.policy.defaultTarget.instance} (${props.statusSnapshot.policy.defaultTarget.protocol})` : 'None'} />
          <Row label="Policy rules" value={`${props.statusSnapshot.policy.rules.length}`} />
        </>
      ) : <EmptyState>No status snapshot yet.</EmptyState>}
    </Panel>
  );
}

export function VerifyResultsPanel(props: { verifyResults: MultitorVerifyResults | null }) {
  return (
    <Panel title="Verify snapshot">
      {props.verifyResults ? (
        <>
          <div className="pill-row">
            <StatusPill tone={props.verifyResults.summary.healthy ? 'ok' : 'danger'}>{props.verifyResults.summary.healthy ? 'Verify healthy' : 'Verify failures'}</StatusPill>
            <StatusPill tone="neutral">{props.verifyResults.summary.okCount}/{props.verifyResults.summary.checkedCount} passed</StatusPill>
          </div>
          <div className="stack">
            {props.verifyResults.instances.map((instance) => (
              <div key={instance.instance} className="list-card align-start">
                <div>
                  <strong>{instance.instance}</strong>
                  <div className="muted">via {instance.via} {instance.port ? `:${instance.port}` : ''}</div>
                  <div className="muted">{instance.ip_text || instance.tor_check?.IP || 'No IP text'}</div>
                </div>
                <StatusPill tone={instance.ok ? 'ok' : 'danger'}>{instance.ok ? 'OK' : 'Fail'}</StatusPill>
              </div>
            ))}
          </div>
        </>
      ) : <EmptyState>No verify results yet.</EmptyState>}
    </Panel>
  );
}

export function DashboardOverviewPanel(props: {
  statusSnapshot: MultitorStatusSnapshot | null;
  config: MultitorConfiguratorState;
  interfaces: NetworkInterfaceInfo[];
  detectedDefaultInterface: string | null;
  connectionTests: ProxyTestResult | null;
  onStart: () => void;
  onNewIdentity: () => void;
  onRefreshCircuits: () => void;
  onAutoDetectInterface: () => void;
  onRunConnectionTest: () => void;
  onSelectInterface: (name: string) => void;
  onSetInstanceCount: (value: number) => void;
  onToggleLaunchd: (value: boolean) => void;
  onToggleKillSwitch: (value: boolean) => void;
}) {
  const activeInstances = props.statusSnapshot?.instances.filter((instance) => instance.tor.up) ?? [];
  const summary = props.statusSnapshot?.summary;
  const testsPassed = props.connectionTests?.entries.filter((entry) => entry.ok).length ?? 0;
  const testsTotal = props.connectionTests?.entries.length ?? 0;
  const endpoints = [
    { label: 'SOCKS5', value: `socks5://127.0.0.1:${props.config.socksBase}` },
    { label: 'HTTP', value: props.config.usePrivoxy ? `http://127.0.0.1:${props.config.privoxyBase}` : 'Disabled' },
    { label: 'Stats', value: `http://127.0.0.1:${props.config.haproxyStatsPort}/stats` },
  ];
  const torVersion = 'Not detected';
  const interfaceRows = props.interfaces.length > 0 ? props.interfaces : [];

  return (
    <div className="dashboard-layout">
      <div className="dashboard-summary-row">
        <div className="summary-stat-card">
          <div className="summary-stat-label">Tor status</div>
          <div className="summary-stat-value">{summary?.healthy ? 'RUNNING' : 'STOPPED'}</div>
        </div>
        <div className="summary-stat-card">
          <div className="summary-stat-label">Instances</div>
          <div className="summary-stat-value">{summary?.instanceCount ?? '—'}</div>
        </div>
        <div className="summary-stat-card">
          <div className="summary-stat-label">Tor version</div>
          <div className={`summary-stat-value ${torVersion === 'Not detected' ? 'danger-text' : ''}`}>{torVersion}</div>
        </div>
      </div>

      <div className="content-grid two-up compact-grid">
        <Panel title="Tor control" subtitle="Start the cluster, request a new identity, and tune instance count.">
          <div className="button-row wrap compact-actions">
            <button className="primary-button" onClick={props.onStart}><Play size={16} /> Start Tor</button>
            <button className="secondary-button" onClick={props.onNewIdentity} disabled={activeInstances.length === 0}><RefreshCw size={16} /> New identity</button>
          </div>
          <div className="dashboard-slider-block">
            <div className="muted">Instance count</div>
            <input className="range-input" type="range" min={1} max={12} value={props.config.instances} onChange={(event) => props.onSetInstanceCount(Number(event.target.value))} />
            <div className="range-labels mono"><span>1</span><strong>{props.config.instances} instances</strong><span>12</span></div>
          </div>
        </Panel>

        <Panel title="Security switches" subtitle="Control PF kill-switch behavior and launchd startup.">
          <div className="stack compact-gap">
            <label className="toggle-setting-row">
              <div>
                <strong>Kill switch</strong>
                <div className="muted">Block all non-Tor traffic via PF</div>
              </div>
              <input type="checkbox" checked={props.config.enableKillSwitch} onChange={(event) => props.onToggleKillSwitch(event.target.checked)} />
            </label>
            <label className="toggle-setting-row">
              <div>
                <strong>Auto-start at login</strong>
                <div className="muted">Install launchd plist</div>
              </div>
              <input type="checkbox" checked={props.config.useLaunchd} onChange={(event) => props.onToggleLaunchd(event.target.checked)} />
            </label>
          </div>
        </Panel>
      </div>

      <div className="content-grid two-up compact-grid">
        <Panel title="Network interface">
          <div className="stack compact-gap">
            {interfaceRows.map((item) => (
              <button key={item.name} className={`interface-card ${props.config.interfaceName === item.name ? 'active' : ''}`} onClick={() => props.onSelectInterface(item.name)}>
                <div className="button-row compact-actions">
                  <span className={`radio-dot ${props.config.interfaceName === item.name ? 'active' : ''}`} />
                  <strong>{item.name}</strong>
                  {props.config.interfaceName === item.name ? <StatusPill tone="ok">active</StatusPill> : null}
                </div>
                <div className="muted">{item.label}{item.ip ? ` · ${item.ip}` : ''}</div>
              </button>
            ))}
            <button className="secondary-button" onClick={props.onAutoDetectInterface}><RefreshCw size={16} /> Auto-detect active interface</button>
          </div>
        </Panel>

        <Panel title="Active circuits" actions={<button className="secondary-button" onClick={props.onRefreshCircuits}><RefreshCw size={16} /> Refresh</button>}>
          {activeInstances.length > 0 ? (
            <div className="stack compact-gap">
              {activeInstances.map((instance) => (
                <div key={instance.name} className="list-card">
                  <div>
                    <strong>{instance.name}</strong>
                    <div className="muted">SOCKS {instance.tor.socksPort} · CTRL {instance.tor.controlPort}</div>
                  </div>
                  <StatusPill tone="ok">up</StatusPill>
                </div>
              ))}
            </div>
          ) : <EmptyState>Tor is not running</EmptyState>}
        </Panel>
      </div>

      <Panel title="Proxy endpoints">
        <div className="stack compact-gap">
          {endpoints.map((item) => (
            <div key={item.label} className="endpoint-row">
              <StatusPill tone={item.label === 'HTTP' ? 'ok' : 'neutral'}>{item.label}</StatusPill>
              <div className="mono endpoint-value">{item.value}</div>
            </div>
          ))}
          <div className="subpanel compact-top">
            <div className="subpanel-title">Quick test</div>
            <div className="endpoint-row">
              <div className="mono endpoint-value">{`curl --socks5 127.0.0.1:${props.config.socksBase} https://check.torproject.org/api/ip`}</div>
              <button className="secondary-button" onClick={props.onRunConnectionTest}><Globe size={16} /> Run</button>
            </div>
            {props.connectionTests ? <div className={`alert ${props.connectionTests.ok ? 'ok' : 'warn'}`}>{testsTotal > 0 ? `${testsPassed}/${testsTotal} checks passed.` : 'No tests executed.'}</div> : null}
          </div>
        </div>
      </Panel>
    </div>
  );
}
