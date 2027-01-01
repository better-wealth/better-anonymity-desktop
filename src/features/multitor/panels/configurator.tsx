import type { ReactNode } from 'react';
import { CheckCircle2, Download, FileCog, FolderOutput, FolderTree, RefreshCw, Save, Shield, SlidersHorizontal, Waypoints, Wifi } from 'lucide-react';
import { CodeBlock, EmptyState, MutedText, Notice, Panel, StatusPill, StatusPillRow } from '../../shared/ui';
import type { GeneratedConfigFile, MultitorConfiguratorState } from '../configurator';

function MetricCard(props: { title: string; value: string; icon: ReactNode }) {
  return (
    <div className="metric-card">
      <div className="metric-title">{props.icon}{props.title}</div>
      <div className="metric-value">{props.value}</div>
    </div>
  );
}

export function ConfiguratorRuntimePanel(props: {
  config: MultitorConfiguratorState;
  onSetNumber: (key: keyof MultitorConfiguratorState, value: number) => void;
  onSetText: (key: keyof MultitorConfiguratorState, value: string) => void;
  onSetBoolean: (key: keyof MultitorConfiguratorState, value: boolean) => void;
  onApplyPreset: (level: MultitorConfiguratorState['anonymityLevel']) => void;
}) {
  return (
    <Panel title="Configurator: runtime + ports" subtitle="Richer renderer-side configuration from repo 1, now with save/export routed through the main process.">
      <div className="metric-grid">
        <MetricCard title="Instances" value={String(props.config.instances)} icon={<SlidersHorizontal size={16} />} />
        <MetricCard title="SOCKS base" value={String(props.config.socksBase)} icon={<Wifi size={16} />} />
        <MetricCard title="LB port" value={String(props.config.lbPort)} icon={<Waypoints size={16} />} />
        <MetricCard title="DNS" value={props.config.enableDnsPort ? 'Enabled' : 'Off'} icon={<Shield size={16} />} />
      </div>
      <div className="form-grid two-columns compact-gap">
        <label className="field-label">Instances<input type="number" value={props.config.instances} onChange={(event) => props.onSetNumber('instances', Number(event.target.value))} /></label>
        <label className="field-label">SOCKS base<input type="number" value={props.config.socksBase} onChange={(event) => props.onSetNumber('socksBase', Number(event.target.value))} /></label>
        <label className="field-label">Control base<input type="number" value={props.config.controlBase} onChange={(event) => props.onSetNumber('controlBase', Number(event.target.value))} /></label>
        <label className="field-label">Load-balancer port<input type="number" value={props.config.lbPort} onChange={(event) => props.onSetNumber('lbPort', Number(event.target.value))} /></label>
        <label className="field-label">Privoxy base<input type="number" value={props.config.privoxyBase} onChange={(event) => props.onSetNumber('privoxyBase', Number(event.target.value))} /></label>
        <label className="field-label">DNSPort base<input type="number" value={props.config.dnsPortBase} onChange={(event) => props.onSetNumber('dnsPortBase', Number(event.target.value))} /></label>
        <label className="field-label">Anonymity preset
          <select value={props.config.anonymityLevel} onChange={(event) => props.onApplyPreset(event.target.value as MultitorConfiguratorState['anonymityLevel'])}>
            <option value="performance">performance</option>
            <option value="balanced">balanced</option>
            <option value="max">max</option>
          </select>
        </label>
        <label className="field-label">MaxCircuitDirtiness<input type="number" value={props.config.maxCircuitDirtiness} onChange={(event) => props.onSetNumber('maxCircuitDirtiness', Number(event.target.value))} /></label>
        <label className="field-label">NewCircuitPeriod<input type="number" value={props.config.newCircuitPeriod} onChange={(event) => props.onSetNumber('newCircuitPeriod', Number(event.target.value))} /></label>
        <label className="field-label">CircuitBuildTimeout<input type="number" value={props.config.circuitBuildTimeout} onChange={(event) => props.onSetNumber('circuitBuildTimeout', Number(event.target.value))} /></label>
      </div>
      <div className="toggle-grid">
        <label className="toggle-row"><input type="checkbox" checked={props.config.usePrivoxy} onChange={(event) => props.onSetBoolean('usePrivoxy', event.target.checked)} /> Enable Privoxy</label>
        <label className="toggle-row"><input type="checkbox" checked={props.config.enableDnsPort} onChange={(event) => props.onSetBoolean('enableDnsPort', event.target.checked)} /> Enable DNSPort</label>
        <label className="toggle-row"><input type="checkbox" checked={props.config.useLaunchd} onChange={(event) => props.onSetBoolean('useLaunchd', event.target.checked)} /> Install via launchd</label>
      </div>
    </Panel>
  );
}

export function ConfiguratorProxyPanel(props: {
  config: MultitorConfiguratorState;
  onSetNumber: (key: keyof MultitorConfiguratorState, value: number) => void;
  onSetText: (key: keyof MultitorConfiguratorState, value: string) => void;
  onSetBoolean: (key: keyof MultitorConfiguratorState, value: boolean) => void;
}) {
  return (
    <Panel title="Configurator: HAProxy + Privoxy + upstream proxy" subtitle="Ports, stats auth, PF-facing interface data, and optional upstream proxy chaining.">
      <div className="toggle-grid">
        <label className="toggle-row"><input type="checkbox" checked={props.config.useUpstreamProxy} onChange={(event) => props.onSetBoolean('useUpstreamProxy', event.target.checked)} /> Use upstream proxy</label>
      </div>
      <div className="form-grid two-columns compact-gap">
        <label className="field-label">HAProxy stats port<input type="number" value={props.config.haproxyStatsPort} onChange={(event) => props.onSetNumber('haproxyStatsPort', Number(event.target.value))} /></label>
        <label className="field-label">HAProxy stats user<input value={props.config.haproxyStatsUser} onChange={(event) => props.onSetText('haproxyStatsUser', event.target.value)} /></label>
        <label className="field-label">HAProxy stats pass<input value={props.config.haproxyStatsPass} onChange={(event) => props.onSetText('haproxyStatsPass', event.target.value)} /></label>
        <label className="field-label">Upstream proxy type
          <select value={props.config.upstreamProxyType} onChange={(event) => props.onSetText('upstreamProxyType', event.target.value)}>
            <option value="Socks4Proxy">Socks4Proxy</option>
            <option value="Socks5Proxy">Socks5Proxy</option>
            <option value="HTTPSProxy">HTTPSProxy</option>
          </select>
        </label>
        <label className="field-label">Upstream proxy addr<input value={props.config.upstreamProxyAddr} onChange={(event) => props.onSetText('upstreamProxyAddr', event.target.value)} /></label>
        <label className="field-label">Upstream proxy port<input type="number" value={props.config.upstreamProxyPort} onChange={(event) => props.onSetNumber('upstreamProxyPort', Number(event.target.value))} /></label>
        <label className="field-label">Upstream proxy user<input value={props.config.upstreamProxyUser} onChange={(event) => props.onSetText('upstreamProxyUser', event.target.value)} /></label>
        <label className="field-label">Upstream proxy pass<input value={props.config.upstreamProxyPass} onChange={(event) => props.onSetText('upstreamProxyPass', event.target.value)} /></label>
      </div>
    </Panel>
  );
}

export function ConfiguratorEditorPanel(props: {
  files: GeneratedConfigFile[];
  selectedKey: string;
  onSelectKey: (key: string) => void;
  currentFile: GeneratedConfigFile | null;
  fileActionMessage: string;
  saveBusy: boolean;
  exportBusy: boolean;
  importBusy: boolean;
  externalConfigPath: string;
  validationOutput: string;
  validationTone: 'ok' | 'neutral' | 'danger';
  validationSource: string;
  policyPreview: string;
  onChangeCurrentFile: (value: string) => void;
  onResetCurrentFile: () => void;
  onReadCurrentFile: () => void;
  onImportBundle: () => void;
  onChooseExternalConfig: () => void;
  onSetExternalConfigPath: (value: string) => void;
  onValidate: () => void;
  onLoadBackendExample: () => void;
  onRefreshPolicyPreview: () => void;
  onSaveCurrent: () => void;
  onExportAll: () => void;
  manifestTone: 'ok' | 'neutral' | 'danger';
  manifestReport: string;
}) {
  return (
    <>
      <Panel title="Configurator: generated artifacts" subtitle="Import a saved bundle back into the configurator, validate it against a structured manifest, auto-migrate supported future schemas into the current state model, load a single artifact for targeted editing, save the current file, or export the whole bundle through the main-process file API.">
        <div className="config-file-tabs">
          {props.files.map((file) => (
            <button
              key={file.key}
              className={file.key === props.selectedKey ? 'config-file-tab active' : 'config-file-tab'}
              onClick={() => props.onSelectKey(file.key)}
              type="button"
            >
              {file.name}
            </button>
          ))}
        </div>
        {props.currentFile ? (
          <>
            <div className="config-editor-header">
              <div>
                <div className="config-editor-title">{props.currentFile.name}</div>
                <MutedText>{props.currentFile.description}</MutedText>
              </div>
              <div className="button-row wrap compact-actions">
                <button className="secondary-button" onClick={props.onImportBundle} disabled={props.importBusy}><FolderTree size={16} /> {props.importBusy ? 'Importing…' : 'Import bundle'}</button>
                <button className="secondary-button" onClick={props.onReadCurrentFile} disabled={props.importBusy}><Download size={16} /> Load current file</button>
                <button className="secondary-button" onClick={props.onResetCurrentFile}><RefreshCw size={16} /> Reset preview</button>
                <button className="primary-button" onClick={props.onSaveCurrent} disabled={props.saveBusy}><Save size={16} /> {props.saveBusy ? 'Saving…' : 'Save current file'}</button>
                <button className="secondary-button" onClick={props.onExportAll} disabled={props.exportBusy}><FolderOutput size={16} /> {props.exportBusy ? 'Exporting…' : 'Export all files'}</button>
              </div>
            </div>
            <textarea className="code-editor" value={props.currentFile.content} onChange={(event) => props.onChangeCurrentFile(event.target.value)} />
          </>
        ) : <EmptyState>No generated file selected.</EmptyState>}
        <Notice tone="neutral">{props.fileActionMessage}</Notice>
        <StatusPillRow className="compact-top">
          <StatusPill tone={props.manifestTone}>{props.manifestTone === 'ok' ? 'Manifest validated' : props.manifestTone === 'danger' ? 'Manifest invalid' : 'Manifest pending / legacy'}</StatusPill>
          <StatusPill tone="neutral">Schema-aware import/export + migration</StatusPill>
        </StatusPillRow>
        <div className="subpanel compact-top">
          <div className="subpanel-title">Bundle manifest + migration report</div>
          <CodeBlock value={props.manifestReport} />
        </div>
      </Panel>

      <Panel title="Configurator: validation + backend examples" subtitle="Validate an external config path, pull the backend example, and refresh the policy preview without changing the stable tool command contract.">
        <div className="form-grid two-columns compact-gap">
          <label className="field-label">External config path
            <div className="inline-input-action">
              <input value={props.externalConfigPath} onChange={(event) => props.onSetExternalConfigPath(event.target.value)} placeholder="Optional existing config.json to validate" />
              <button className="secondary-button" onClick={props.onChooseExternalConfig} type="button">Browse</button>
            </div>
          </label>
          <div className="field-label">Actions
            <div className="button-row wrap compact-actions">
              <button className="secondary-button" onClick={props.onValidate}><CheckCircle2 size={16} /> Validate</button>
              <button className="secondary-button" onClick={props.onLoadBackendExample}><FileCog size={16} /> Load backend example</button>
              <button className="secondary-button" onClick={props.onRefreshPolicyPreview}><Download size={16} /> Refresh policy preview</button>
            </div>
          </div>
        </div>
        <div className="content-grid two-up compact-grid">
          <div className="subpanel">
            <div className="subpanel-title">Validation output</div>
            <StatusPillRow className="compact-top">
              <StatusPill tone={props.validationTone}>{props.validationTone === 'ok' ? 'Validation passed' : props.validationTone === 'danger' ? 'Validation failed' : 'Validation pending'}</StatusPill>
              <StatusPill tone="neutral">{props.validationSource}</StatusPill>
            </StatusPillRow>
            <CodeBlock value={props.validationOutput} />
          </div>
          <div className="subpanel">
            <div className="subpanel-title">Policy preview</div>
            <CodeBlock value={props.policyPreview} />
          </div>
        </div>
      </Panel>
    </>
  );
}

export function TorrcEditorWorkbenchPanel(props: {
  torrcContent: string;
  config: MultitorConfiguratorState;
  onSaveTorrc: () => void;
}) {
  const directives = [
    `SocksPort ${props.config.socksBase}`,
    `ControlPort ${props.config.controlBase}`,
    `ExitNodes ${props.config.exitNodes}`,
    `ExcludeNodes ${props.config.excludeNodes}`,
    `StrictNodes ${props.config.strictNodes ? 1 : 0}`,
    `UseBridges ${props.config.useBridges ? 1 : 0}`,
    `NumEntryGuards ${props.config.anonymityLevel === 'max' ? 4 : props.config.anonymityLevel === 'balanced' ? 3 : 2}`,
    `MaxCircuitDirtiness ${props.config.maxCircuitDirtiness}`,
  ];
  return (
    <Panel title="Torrc editor" subtitle="Config-editor view with common directives and save action from the screenshots.">
      <div className="button-row wrap compact-actions panel-actions-spread">
        <StatusPill tone="neutral">Preset: {props.config.anonymityLevel}</StatusPill>
        <button className="secondary-button" onClick={props.onSaveTorrc}><Save size={16} /> Save torrc</button>
      </div>
      <textarea className="code-editor compact-editor large-editor" readOnly value={props.torrcContent} />
      <div className="subpanel compact-top">
        <div className="subpanel-title">Common directives</div>
        <div className="directive-grid">
          {directives.map((directive) => (
            <div key={directive} className="directive-card">
              <div className="mono">{directive}</div>
              <MutedText>Common Tor tuning option</MutedText>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
