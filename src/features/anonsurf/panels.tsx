import {
  Activity,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Import,
  Info,
  Lock,
  MapPinned,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Terminal,
  Unlock,
  Wrench,
} from 'lucide-react';
import { BackendErrorCallout, CodeBlock, EmptyState, Panel, Row, StatusPill } from '../shared/ui';
import type { BridgeValidationResult, CheckAnonsurfInstallationResult, CommandEnvelope } from '../../../electron/backend/core/ipc-contract';
import type { BackendIssue } from '../shared/backend-issues';
import { issueFromEnvelope } from '../shared/backend-issues';
import type {
  ConfigData,
  DependencyData,
  LogsData,
  NetworkServiceState,
  PfCheckData,
  PolicyShowData,
  StatusData,
  VerifyData,
} from './types';

function MetricCard(props: { title: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="metric-card">
      <div className="metric-title">{props.icon}{props.title}</div>
      <div className="metric-value">{props.value}</div>
    </div>
  );
}

function IssueBlock(props: { title: string; items: string[]; tone: 'warn' | 'danger'; empty: string }) {
  return (
    <div className="issue-block">
      <div className="subpanel-title">{props.title}</div>
      {props.items.length > 0 ? (
        <ul className={props.tone === 'danger' ? 'issue-list danger' : 'issue-list warn'}>
          {props.items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : (
        <div className="muted">{props.empty}</div>
      )}
    </div>
  );
}

function TagList(props: { items: string[]; emptyLabel: string }) {
  if (props.items.length === 0) {
    return <div className="muted">{props.emptyLabel}</div>;
  }
  return (
    <div className="tag-list">
      {props.items.map((item) => <span key={item} className="tag">{item}</span>)}
    </div>
  );
}

function CheckTile(props: { label: string; ok: boolean }) {
  return (
    <div className="check-tile">
      <div className="check-tile-icon">{props.ok ? <CheckCircle2 size={16} /> : <Shield size={16} />}</div>
      <div>
        <div className="check-tile-label">{props.label}</div>
        <div className="muted">{props.ok ? 'OK' : 'Missing / false'}</div>
      </div>
    </div>
  );
}

function flattenLogs(logs: LogsData | null): Array<{ source: string; line: string }> {
  if (!logs) {
    return [];
  }

  return [
    ...logs.files.tor_log.tail.map((line) => ({ source: 'tor', line })),
    ...logs.files.stdout_log.tail.map((line) => ({ source: 'stdout', line })),
    ...logs.files.stderr_log.tail.map((line) => ({ source: 'stderr', line })),
  ].slice(-160);
}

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

export function ProfileStartupPanel(props: {
  config: ConfigData | null;
  effectiveProfile: string;
  selectedProfile: string;
  torUser: string;
  forceStart: boolean;
  onProfileChange: (value: string) => void;
  onTorUserChange: (value: string) => void;
  onForceStartChange: (value: boolean) => void;
  onConfigInit: () => void;
  onVerify: () => void;
}) {
  return (
    <Panel title="Profile + startup options" subtitle="These are the real renderer controls from the standalone Anonsurf shell, moved into feature modules.">
      <label className="field-label">
        Profile selector
        <select value={props.selectedProfile} onChange={(event) => props.onProfileChange(event.target.value)}>
          {(props.config?.profiles ?? []).map((profile) => (
            <option key={profile.name} value={profile.name}>{profile.name}</option>
          ))}
        </select>
      </label>
      <label className="field-label">
        Tor runtime user
        <input value={props.torUser} onChange={(event) => props.onTorUserChange(event.target.value)} placeholder="Leave blank to auto-detect console user" />
      </label>
      <label className="toggle-row">
        <input type="checkbox" checked={props.forceStart} onChange={(event) => props.onForceStartChange(event.target.checked)} />
        <span>Force SOCKS takeover when starting</span>
      </label>
      <Row label="Effective profile" value={props.effectiveProfile || 'Unknown'} />
      <div className="button-row wrap">
        <button className="secondary-button" onClick={props.onConfigInit}>
          <FileText size={16} /> Prepare config
        </button>
        <button className="secondary-button" onClick={props.onVerify}>
          <ShieldAlert size={16} /> Verify
        </button>
      </div>
    </Panel>
  );
}

export function CurrentStatePanel(props: {
  status: StatusData | null;
  config: ConfigData | null;
  backendPath: string;
}) {
  const summary = props.status?.summary;
  const effectiveConfig = props.status?.effective_config ?? props.config?.effective_config;
  const isActive = Boolean(summary?.active);
  const isInitialized = Boolean(summary?.initialized);

  return (
    <Panel title="Current state">
      <div className="pill-row">
        <StatusPill tone={isActive ? 'ok' : 'neutral'}>{isActive ? 'Active' : 'Inactive'}</StatusPill>
        <StatusPill tone={isInitialized ? 'ok' : 'warn'}>{isInitialized ? 'Initialized' : 'Needs init'}</StatusPill>
        <StatusPill tone={summary?.socks_listener ? 'ok' : 'danger'}>{summary?.socks_listener ? 'SOCKS reachable' : 'SOCKS down'}</StatusPill>
        <StatusPill tone={summary?.control_listener ? 'ok' : 'danger'}>{summary?.control_listener ? 'Control reachable' : 'Control down'}</StatusPill>
      </div>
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
      <div className="event-list mono small medium-scroll">
        {props.activity.map((item) => (
          <div key={item}>{item}</div>
        ))}
      </div>
    </Panel>
  );
}

export function VerifySummaryPanel(props: { verifyData: VerifyData | null; onVerify: () => void; busyAction: string }) {
  return (
    <Panel title="Backend verify snapshot" actions={<button className="secondary-button" onClick={props.onVerify} disabled={Boolean(props.busyAction)}><CheckCircle2 size={16} /> Run verify</button>}>
      {props.verifyData ? (
        <>
          <div className="pill-row">
            <StatusPill tone={props.verifyData.health.ok ? 'ok' : 'danger'}>{props.verifyData.health.ok ? 'Healthy' : 'Issues detected'}</StatusPill>
            <StatusPill tone="neutral">{props.verifyData.health.issue_count} issues</StatusPill>
            <StatusPill tone="neutral">{props.verifyData.health.warning_count} warnings</StatusPill>
          </div>
          <IssueBlock title="Issues" items={props.verifyData.issues} tone="danger" empty="No issues reported." />
          <IssueBlock title="Warnings" items={props.verifyData.warnings} tone="warn" empty="No warnings reported." />
        </>
      ) : <EmptyState>No verify data yet.</EmptyState>}
    </Panel>
  );
}

export function NetworkServicesPanel(props: { services: NetworkServiceState[] }) {
  return (
    <Panel title="Network services snapshot">
      {props.services.length > 0 ? (
        <div className="stack">
          {props.services.map((service) => (
            <div key={service.name} className="subpanel">
              <strong>{service.name}</strong>
              <Row label="DNS" value={service.dns.join(', ') || 'System default'} />
              <Row label="SOCKS" value={service.socks.Enabled || 'Unknown'} />
            </div>
          ))}
        </div>
      ) : <EmptyState>No network service snapshot yet.</EmptyState>}
    </Panel>
  );
}

export function ConfigEditorPanel(props: {
  editableConfig: string;
  configDirty: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
}) {
  return (
    <Panel title="Editable config.ini" actions={<button className="primary-button" onClick={props.onSave} disabled={!props.configDirty}><Save size={16} /> Save config</button>}>
      <textarea
        className="code-editor"
        value={props.editableConfig}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </Panel>
  );
}

export function ConfigValidationPanel(props: { config: ConfigData | null; editableConfig: string; validationEnvelope: CommandEnvelope | null; onValidate: () => void; busyAction: string }) {
  const payload = (props.validationEnvelope?.data as { validation?: ConfigData['validation'] } | undefined)?.validation;
  const validation = payload ?? props.config?.validation ?? null;
  const validationIssue = issueFromEnvelope(props.validationEnvelope);
  return (
    <Panel title="Config validation panel" actions={<button className="secondary-button" onClick={props.onValidate} disabled={Boolean(props.busyAction)}><CheckCircle2 size={16} /> Validate edited config</button>}>
      <div className="muted">Current editor size: {props.editableConfig.length} chars</div>
      <StatusPill tone={validation?.ok ? 'ok' : 'danger'}>{validation?.ok ? 'Validation passing' : 'Validation issues present'}</StatusPill>
      <BackendErrorCallout issue={validationIssue} />
      <IssueBlock title="Errors" items={validation?.errors ?? []} tone="danger" empty="No validation errors." />
      <IssueBlock title="Warnings" items={validation?.warnings ?? []} tone="warn" empty="No validation warnings." />
    </Panel>
  );
}

export function BridgePolicyPanel(props: {
  bridgeTransport: string;
  replaceBridges: boolean;
  effectiveProfileName: string;
  profileDescription: string;
  bridgeLines: string[];
  bridgeInput: string;
  bridgeValidation: BridgeValidationResult | null;
  bridgeIssue: BackendIssue | null;
  policyPreview: PolicyShowData | null;
  onBridgeTransportChange: (value: string) => void;
  onReplaceBridgesChange: (value: boolean) => void;
  onBridgeInputChange: (value: string) => void;
  onImportBridges: () => void;
  onImportBridgeText: () => void;
}) {
  return (
    <div className="stack">
      <Panel title="Bridge import + active profile" actions={<button className="secondary-button" onClick={props.onImportBridges}><Import size={16} /> Import file</button>}>
        <label className="field-label">
          Bridge transport override
          <input value={props.bridgeTransport} onChange={(event) => props.onBridgeTransportChange(event.target.value)} />
        </label>
        <label className="toggle-row">
          <input type="checkbox" checked={props.replaceBridges} onChange={(event) => props.onReplaceBridgesChange(event.target.checked)} />
          <span>Replace existing bridge lines</span>
        </label>
        <label className="field-label">
          Paste bridge lines
          <textarea className="code-editor compact" value={props.bridgeInput} onChange={(event) => props.onBridgeInputChange(event.target.value)} placeholder="Paste one bridge line per row, then validate and import." />
        </label>
        <div className="button-row wrap">
          <button className="primary-button" onClick={props.onImportBridgeText} disabled={!props.bridgeInput.trim()}>
            <Import size={16} /> Validate & import pasted bridges
          </button>
        </div>
        <BackendErrorCallout issue={props.bridgeIssue} />
        {props.bridgeValidation ? (
          <div className={props.bridgeValidation.ok ? 'alert ok' : 'alert danger'}>
            {props.bridgeValidation.ok ? `Validated ${props.bridgeValidation.validCount} bridge line(s).` : props.bridgeValidation.issues.join(' ')}
          </div>
        ) : null}
        <Row label="Selected profile" value={props.effectiveProfileName || 'Unknown'} />
        <Row label="Profile description" value={props.profileDescription || '—'} />
        <TagList items={props.bridgeLines} emptyLabel="No bridge lines loaded in the effective profile." />
      </Panel>

      <Panel title="Policy preview / policy-show output">
        {props.policyPreview ? (
          <>
            <Row label="Policy" value={props.policyPreview.policy.name} />
            <Row label="Mode" value={props.policyPreview.policy.mode} />
            <div className="subpanel">
              <div className="subpanel-title">Bypass targets</div>
              <TagList items={props.policyPreview.policy.bypass_targets} emptyLabel="No resolved bypass targets." />
            </div>
            <div className="subpanel">
              <div className="subpanel-title">Torify targets</div>
              <TagList items={props.policyPreview.policy.torify_targets} emptyLabel="No resolved torify targets." />
            </div>
          </>
        ) : <EmptyState>No active policy preview available for this profile.</EmptyState>}
      </Panel>
    </div>
  );
}

export function PfVerificationPanel(props: { pfcheck: PfCheckData | null; busyAction: string; pfApplyMessage: string; pfIssue: BackendIssue | null; onApplyPf: () => void; onRefreshPf: () => void }) {
  return (
    <Panel title="PF verification panel" actions={<div className="button-row wrap"><button className="secondary-button" onClick={props.onRefreshPf} disabled={Boolean(props.busyAction)}><RefreshCw size={16} /> Re-check PF</button><button className="primary-button" onClick={props.onApplyPf} disabled={Boolean(props.busyAction)}><Shield size={16} /> Apply generated PF rules</button></div>}>
      {props.pfApplyMessage ? <div className="alert ok">{props.pfApplyMessage}</div> : null}
      <BackendErrorCallout issue={props.pfIssue} />
      <div className="check-grid">
        <CheckTile label="pf.conf anchor block" ok={Boolean(props.pfcheck?.checks.pf_conf_has_anchor_block)} />
        <CheckTile label="Anchor file exists" ok={Boolean(props.pfcheck?.checks.anchor_file_exists)} />
        <CheckTile label="Runtime anchor present" ok={Boolean(props.pfcheck?.checks.anchor_present_runtime)} />
        <CheckTile label="Transparent mode requested" ok={Boolean(props.pfcheck?.checks.transparent_mode_requested)} />
      </div>
      <div className="subpanel">
        <div className="subpanel-title">PF rules</div>
        <CodeBlock value={props.pfcheck?.pf_status.rules || 'No PF rules collected yet.'} />
      </div>
      <div className="subpanel">
        <div className="subpanel-title">PF NAT</div>
        <CodeBlock value={props.pfcheck?.pf_status.nat || 'No PF NAT output collected yet.'} />
      </div>
    </Panel>
  );
}

export function DependencyPanel(props: { deps: DependencyData | null; depsEnvelope?: CommandEnvelope | null; onInstallDeps: () => void }) {
  return (
    <Panel title="Dependency / install status panel" actions={<button className="secondary-button" onClick={props.onInstallDeps}><Download size={16} /> Install missing</button>}>
      <BackendErrorCallout issue={issueFromEnvelope(props.depsEnvelope)} />
      {(props.deps?.items ?? []).length > 0 ? (
        <div className="stack">
          {(props.deps?.items ?? []).map((item) => (
            <div key={item.formula} className="list-card">
              <div>
                <strong>{item.formula}</strong>
                <div className="muted">{item.required_for}</div>
                <div className="muted mono">{item.resolved_path || 'Not resolved'}</div>
              </div>
              <StatusPill tone={item.installed ? 'ok' : 'danger'}>{item.installed ? 'Installed' : 'Missing'}</StatusPill>
            </div>
          ))}
        </div>
      ) : <EmptyState>No dependency snapshot yet.</EmptyState>}
    </Panel>
  );
}

export function LogsPanel(props: { logs: LogsData | null; logsStreaming: boolean; statusStreaming: boolean }) {
  const mergedLogs = flattenLogs(props.logs);
  return (
    <Panel title="Live backend logs">
      <div className="pill-row">
        <StatusPill tone={props.logsStreaming ? 'ok' : 'warn'}>{props.logsStreaming ? 'IPC log stream active' : 'IPC log stream idle'}</StatusPill>
        <StatusPill tone={props.statusStreaming ? 'ok' : 'warn'}>{props.statusStreaming ? 'IPC status stream active' : 'IPC status stream idle'}</StatusPill>
      </div>
      <div className="event-list mono small tall">
        {mergedLogs.length > 0 ? mergedLogs.map(({ source, line }, index) => (
          <div key={`${source}-${index}`} className="event-row">
            <span className="event-source">[{source}]</span>
            <span>{line}</span>
          </div>
        )) : 'No logs collected yet.'}
      </div>
    </Panel>
  );
}

export function GeneratedFilesPanel(props: { config: ConfigData | null; onSaveTorrc: () => void; onSavePfAnchor: () => void; onExportAll: () => void }) {
  return (
    <div className="stack">
      <Panel title="Generated files" actions={<div className="button-row wrap"><button className="secondary-button" onClick={props.onSaveTorrc}><Save size={16} /> Save torrc</button><button className="secondary-button" onClick={props.onSavePfAnchor}><Save size={16} /> Save PF anchor</button><button className="primary-button" onClick={props.onExportAll}><FolderOpen size={16} /> Export bundle</button></div>}>
        <div className="subpanel">
          <div className="subpanel-title">PF anchor preview</div>
          <CodeBlock value={props.config?.pf_anchor || 'PF anchor has not been generated yet.'} />
        </div>
        <div className="subpanel">
          <div className="subpanel-title">Generated torrc</div>
          <CodeBlock value={props.config?.torrc || 'torrc has not been generated yet.'} />
        </div>
      </Panel>
      <Panel title="Backend paths">
        <CodeBlock value={JSON.stringify(props.config?.paths ?? {}, null, 2)} />
      </Panel>
    </div>
  );
}

export function InstallNotesPanel(props: {
  backendStatus?: 'ready' | 'missing_backend' | 'missing_dependencies';
  backendNotes?: string[];
  backendDependencies?: Array<{ name: string; found: boolean; path: string | null; requiredFor?: string; optional?: boolean }>;
  onRefreshPaths: () => void;
}) {
  const missingRequired = (props.backendDependencies ?? []).filter((item) => !item.optional && !item.found);
  const optionalMissing = (props.backendDependencies ?? []).filter((item) => item.optional && !item.found);

  return (
    <Panel title="Environment readiness" actions={<button className="secondary-button" onClick={props.onRefreshPaths}><RefreshCw size={16} /> Refresh scan</button>}>
      <div className="pill-row">
        <StatusPill tone={props.backendStatus === 'ready' ? 'ok' : props.backendStatus === 'missing_dependencies' ? 'warn' : 'danger'}>
          {props.backendStatus === 'ready' ? 'Ready' : props.backendStatus === 'missing_dependencies' ? 'Dependencies missing' : 'Backend missing'}
        </StatusPill>
      </div>
      {props.backendNotes && props.backendNotes.length > 0 ? <div className="alert warn">{props.backendNotes.join(' · ')}</div> : null}
      {(props.backendDependencies ?? []).length > 0 ? (
        <div className="stack compact-gap">
          {(props.backendDependencies ?? []).map((item) => (
            <div key={item.name} className="list-card">
              <div>
                <strong>{item.name}</strong>
                <div className="muted">{item.requiredFor || 'Dependency probe'}</div>
                <div className="muted mono">{item.path || 'Not resolved'}</div>
              </div>
              <StatusPill tone={item.found ? 'ok' : item.optional ? 'neutral' : 'danger'}>{item.found ? 'Found' : item.optional ? 'Optional missing' : 'Missing'}</StatusPill>
            </div>
          ))}
          {missingRequired.length > 0 ? <div className="alert danger">Install required tools before privileged actions: {missingRequired.map((item) => item.name).join(', ')}.</div> : <div className="alert ok">Required backend tools are resolved.</div>}
          {optionalMissing.length > 0 ? <div className="muted">Optional extras not found: {optionalMissing.map((item) => item.name).join(', ')}.</div> : null}
        </div>
      ) : <EmptyState>No backend dependency probe available yet.</EmptyState>}
    </Panel>
  );
}

export function AboutPanel() {
  const links = [
    { label: 'Original Project', href: 'https://github.com/Und3rf10w/kali-anonsurf', icon: <ExternalLink size={16} /> },
    { label: 'Tor Project', href: 'https://www.torproject.org/', icon: <Globe size={16} /> },
    { label: 'Homebrew', href: 'https://brew.sh/', icon: <Wrench size={16} /> },
    { label: 'EFF', href: 'https://www.eff.org/', icon: <Shield size={16} /> },
  ];
  return (
    <section className="anonsurf-about-screen">
      <div className="anonsurf-about-hero-icon"><Shield size={42} /></div>
      <h2>About macOS Anonsurf</h2>
      <p>
        This project is a conceptual port of the famous kali-anonsurf tool for the macOS environment. It
        aims to provide a similar "one-click" experience for total system anonymity using Tor.
      </p>
      <div className="anonsurf-about-links">
        {links.map((link) => (
          <a key={link.label} className="secondary-button link-button" href={link.href} target="_blank" rel="noreferrer">
            {link.icon} {link.label}
          </a>
        ))}
      </div>
      <div className="anonsurf-about-divider" />
      <div className="anonsurf-about-footer">© 2026 macOS Anonsurf Dashboard. Use responsibly for privacy and research.</div>
    </section>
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
  config: ConfigData | null;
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

export function GuideStepsPanel(props: {
  deps: DependencyData | null;
  backendPath: string;
  installCheck: CheckAnonsurfInstallationResult | null;
  onCheckInstallation: () => void;
  onInstallMissing: () => void;
  busyAction: string;
}) {
  const steps = [
    {
      step: 1,
      title: 'Install Homebrew',
      detail: 'Skip if Homebrew is already installed.',
      command: '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"',
    },
    {
      step: 2,
      title: 'Install Tor & bridges',
      detail: 'Install the Tor service, torsocks for CLI proxying, and obfs4proxy for bridges.',
      command: 'brew install tor torsocks obfs4proxy',
    },
    {
      step: 3,
      title: 'Verify installation',
      detail: 'Make sure Tor and the bridge helper binaries are on PATH.',
      command: 'tor --version && obfs4proxy -version',
    },
    {
      step: 4,
      title: 'Initialize the Anonsurf backend',
      detail: 'Creates config, torrc, and PF anchor files through the merged shell.',
      command: `python3 ${props.backendPath || 'backends/anonsurf/anonsurf.py'} init --json`,
    },
  ];

  return (
    <Panel title="Tor installation guide" subtitle="Richer step-by-step install guidance inspired by the original Guide screen." actions={<div className="button-row wrap"><button className="secondary-button" onClick={props.onCheckInstallation} disabled={Boolean(props.busyAction)}><CheckCircle2 size={16} /> Check installation</button><button className="primary-button" onClick={props.onInstallMissing} disabled={Boolean(props.busyAction)}><Download size={16} /> Install missing</button></div>}>
      <div className="stack">
        {props.installCheck ? (
          <div className={props.installCheck.depsEnvelope.ok ? 'alert ok' : 'alert danger'}>
            {props.installCheck.depsEnvelope.message}
          </div>
        ) : null}
        {steps.map((item) => (
          <div key={item.step} className="list-card install-step-card">
            <div className="install-step-index">{item.step}</div>
            <div className="stack compact-gap">
              <strong>{item.title}</strong>
              <div className="muted">{item.detail}</div>
              <CodeBlock value={item.command} />
            </div>
          </div>
        ))}
        <div className="pill-row">
          {(props.deps?.items ?? []).map((item) => (
            <StatusPill key={item.formula} tone={item.installed ? 'ok' : 'danger'}>{item.formula}</StatusPill>
          ))}
        </div>
      </div>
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
      <div className="event-list mono small tall">
        {mergedLogs.length > 0 ? mergedLogs.map(({ source, line }, index) => (
          <div key={`${source}-${index}`} className="event-row">
            <span className="event-source">[{source}]</span>
            <span>{line}</span>
          </div>
        )) : 'No backend log feed yet.'}
      </div>
    </Panel>
  );
}
