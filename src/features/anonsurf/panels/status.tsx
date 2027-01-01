import { Activity, CheckCircle2, Globe, Info, Lock, MapPinned, RefreshCw, Settings, Sparkles, Terminal, Unlock, Wrench } from 'lucide-react';
import { BackendErrorCallout, EmptyState, EventLogList, Panel, Row, StatusPill, StatusPillRow } from '../../shared/ui';
import type { BackendIssue } from '../../shared/backend-issues';
import type { LogsData, PfCheckData, StatusData, VerifyData } from '../types';
import { CheckTile, IssueBlock, MetricCard, flattenLogs } from './shared';

export function RuntimeControlsPanel(props: {
  busyAction: string;
  selectedProfile: string;
  isActive: boolean;
  summary: StatusData['summary'] | null | undefined;
  logsStreaming: boolean;
  statusStreaming: boolean;
  onToggle: () => void;
  onInit: () => void;
  onValidate: () => void;
  onNewnym: () => void;
  backendIssue: BackendIssue | null;
}) {
  return (
    <Panel title="Runtime controls" subtitle="Ported from the real Anonsurf desktop shell, now running over the shared privacySuite IPC.">
      <div className="metric-grid">
        <MetricCard title="Backend" value={props.busyAction || (props.isActive ? 'Active' : 'Idle')} icon={<Activity size={16} />} />
        <MetricCard title="Selected profile" value={props.selectedProfile || 'default'} icon={<Settings size={16} />} />
        <MetricCard title="Tor IP" value={props.summary?.tor_ip || 'Unknown'} icon={<Globe size={16} />} />
        <MetricCard title="Streams" value={`${props.logsStreaming ? 'Logs' : 'No logs'} / ${props.statusStreaming ? 'Status' : 'No status'}`} icon={<Terminal size={16} />} />
      </div>
      <BackendErrorCallout issue={props.backendIssue} />
      <div className="button-grid two-up-buttons">
        <button className="primary-button" onClick={props.onToggle}>
          {props.isActive ? <Unlock size={16} /> : <Lock size={16} />}
          {props.isActive ? 'Stop anonsurf' : 'Start anonsurf'}
        </button>
        <button className="secondary-button" onClick={props.onInit}>
          <Wrench size={16} /> Initialize backend
        </button>
        <button className="secondary-button" onClick={props.onValidate}>
          <CheckCircle2 size={16} /> Validate config
        </button>
        <button className="secondary-button" onClick={props.onNewnym}>
          <RefreshCw size={16} /> New identity
        </button>
      </div>
    </Panel>
  );
}

export function CurrentStatePanel(props: {
  status: StatusData | null;
  config: { effective_config?: StatusData['effective_config'] } | null;
  backendPath: string;
}) {
  const summary = props.status?.summary;
  const effectiveConfig = props.status?.effective_config ?? props.config?.effective_config;
  const isActive = Boolean(summary?.active);
  const isInitialized = Boolean(summary?.initialized);

  return (
    <Panel title="Current state">
      <StatusPillRow>
        <StatusPill tone={isActive ? 'ok' : 'neutral'}>{isActive ? 'Active' : 'Inactive'}</StatusPill>
        <StatusPill tone={isInitialized ? 'ok' : 'warn'}>{isInitialized ? 'Initialized' : 'Needs init'}</StatusPill>
        <StatusPill tone={summary?.socks_listener ? 'ok' : 'danger'}>{summary?.socks_listener ? 'SOCKS reachable' : 'SOCKS down'}</StatusPill>
        <StatusPill tone={summary?.control_listener ? 'ok' : 'danger'}>{summary?.control_listener ? 'Control reachable' : 'Control down'}</StatusPill>
      </StatusPillRow>
      <Row label="Transparent PF mode" value={effectiveConfig?.transparent_tcp ? 'Enabled' : 'Disabled'} />
      <Row label="Bridge mode" value={effectiveConfig?.bridge_enabled ? `Enabled (${effectiveConfig.bridge_transport})` : 'Disabled'} />
      <Row label="Policy" value={effectiveConfig?.policy_name || 'None'} />
      <Row label="Tor check" value={summary?.tor_is_tor === null ? 'Unknown' : summary?.tor_is_tor ? 'IsTor=true' : 'IsTor=false'} />
      <Row label="Backend path" value={props.backendPath || 'Unknown'} mono />
    </Panel>
  );
}

export function ActivityPanel(props: { activity: string[] }) {
  return (
    <Panel title="Activity stream">
      <EventLogList entries={props.activity.map((item) => ({ key: item, line: item }))} emptyLabel="No activity yet." className="medium-scroll" />
    </Panel>
  );
}

export function VerifySummaryPanel(props: { verifyData: VerifyData | null; onVerify: () => void; busyAction: string }) {
  return (
    <Panel title="Backend verify snapshot" actions={<button className="secondary-button" onClick={props.onVerify} disabled={Boolean(props.busyAction)}><CheckCircle2 size={16} /> Run verify</button>}>
      {props.verifyData ? (
        <>
          <StatusPillRow>
            <StatusPill tone={props.verifyData.health.ok ? 'ok' : 'danger'}>{props.verifyData.health.ok ? 'Healthy' : 'Issues detected'}</StatusPill>
            <StatusPill tone="neutral">{props.verifyData.health.issue_count} issues</StatusPill>
            <StatusPill tone="neutral">{props.verifyData.health.warning_count} warnings</StatusPill>
          </StatusPillRow>
          <IssueBlock title="Issues" items={props.verifyData.issues} tone="danger" empty="No issues reported." />
          <IssueBlock title="Warnings" items={props.verifyData.warnings} tone="warn" empty="No warnings reported." />
        </>
      ) : <EmptyState>No verify data yet.</EmptyState>}
    </Panel>
  );
}

export function LogsPanel(props: { logs: LogsData | null; logsStreaming: boolean; statusStreaming: boolean }) {
  const mergedLogs = flattenLogs(props.logs);
  return (
    <Panel title="Live backend logs">
      <StatusPillRow>
        <StatusPill tone={props.logsStreaming ? 'ok' : 'warn'}>{props.logsStreaming ? 'IPC log stream active' : 'IPC log stream idle'}</StatusPill>
        <StatusPill tone={props.statusStreaming ? 'ok' : 'warn'}>{props.statusStreaming ? 'IPC status stream active' : 'IPC status stream idle'}</StatusPill>
      </StatusPillRow>
      <EventLogList entries={mergedLogs.map(({ source, line }, index) => ({ key: `${source}-${index}`, source, line }))} emptyLabel="No logs collected yet." className="tall" />
    </Panel>
  );
}

export function SecurityChecklistPanel(props: {
  status: StatusData | null;
  verifyData: VerifyData | null;
  pfcheck: PfCheckData | null;
}) {
  const checks = [
    { label: 'Tor service running', ok: Boolean(props.status?.summary.active) },
    { label: 'PF rules applied', ok: Boolean(props.pfcheck?.checks.anchor_present_runtime) },
    { label: 'DNS leak protection', ok: Boolean(props.status?.effective_config?.set_dns) },
    { label: 'Bridge / transport ready', ok: Boolean(props.status?.effective_config?.bridge_enabled ? props.status?.effective_config?.client_transport_plugin || props.status?.effective_config?.bridge_lines.length : true) },
  ];

  return (
    <Panel title="Security checklist" subtitle="Screenshot-inspired status card showing the same checklist concepts as the original shell.">
      <div className="check-grid">
        {checks.map((item) => (
          <CheckTile key={item.label} label={item.label} ok={item.ok} />
        ))}
      </div>
      <IssueBlock title="Latest verify warnings" items={props.verifyData?.warnings ?? []} tone="warn" empty="No active warnings from the backend verify snapshot." />
    </Panel>
  );
}

export function QuickSettingsPanel(props: {
  status: StatusData | null;
  config: { effective_config?: StatusData['effective_config'] } | null;
}) {
  const effective = props.status?.effective_config ?? props.config?.effective_config;
  const primaryService = props.status?.network_services?.[0]?.name ?? 'Auto-detected';
  return (
    <Panel title="Settings snapshot" subtitle="Merged quick settings card based on the original Anonsurf status screen.">
      <Row label="Network interface" value={primaryService} />
      <Row label="Auto-start on login" value={props.status?.launchd.loaded ? 'Enabled' : 'Disabled'} />
      <Row label="Kill switch (PF)" value={props.status?.pf.anchor_present ? 'Enabled' : 'Disabled'} />
      <Row label="Bridge transport" value={effective?.bridge_enabled ? effective.bridge_transport : 'Direct'} />
      <Row label="Policy" value={effective?.policy_name || 'Default'} />
    </Panel>
  );
}

export function StatusStoryPanel(props: { status: StatusData | null; verifyData: VerifyData | null; logs: LogsData | null }) {
  const ip = props.status?.summary.tor_ip || 'Unknown';
  const provider = props.verifyData?.snapshot?.tor_check?.IP ? 'Tor-check snapshot available' : 'Awaiting verify snapshot';
  const mergedLogs = flattenLogs(props.logs).slice(-8).reverse();
  return (
    <Panel title="Status story" subtitle="Public IP, routing posture, and a polished activity feed pulled from the original shell layout.">
      <div className="metric-grid">
        <MetricCard title="Public IP" value={ip} icon={<Globe size={16} />} />
        <MetricCard title="Location / ISP" value={provider} icon={<MapPinned size={16} />} />
        <MetricCard title="Mode" value={props.status?.effective_config?.transparent_tcp ? 'Transparent PF' : 'SOCKS only'} icon={<Sparkles size={16} />} />
        <MetricCard title="Health" value={props.verifyData?.health.ok ? 'Healthy' : 'Needs review'} icon={<Info size={16} />} />
      </div>
      <EventLogList entries={mergedLogs.map(({ source, line }, index) => ({ key: `${source}-${index}`, source, line }))} emptyLabel="No backend log feed yet." className="tall" />
    </Panel>
  );
}
