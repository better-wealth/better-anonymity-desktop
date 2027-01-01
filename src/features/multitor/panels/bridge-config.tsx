import { CheckCircle2, Download, Trash2 } from 'lucide-react';
import { BackendErrorCallout, CodeBlock, EmptyState, Panel, StatusPill } from '../../shared/ui';
import type { BridgeValidationResult } from '../../../../electron/backend/core/ipc-contract';
import { issueFromHelperResult } from '../../shared/backend-issues';
import type { BridgeTransport, MultitorConfiguratorState } from '../configurator';

export function ConfiguratorBridgePanel(props: {
  config: MultitorConfiguratorState;
  bridgeValidation: string[];
  onSetText: (key: keyof MultitorConfiguratorState, value: string) => void;
  onSetBoolean: (key: keyof MultitorConfiguratorState, value: boolean) => void;
  onTransportChange: (transport: BridgeTransport) => void;
  onChooseBridgeFile: () => void;
}) {
  return (
    <Panel title="Configurator: bridges + network policy" subtitle="Bridge lines, exit policies, and transport-plugin settings from the richer configurator flow.">
      <div className="toggle-grid">
        <label className="toggle-row"><input type="checkbox" checked={props.config.useBridges} onChange={(event) => props.onSetBoolean('useBridges', event.target.checked)} /> Use bridges</label>
        <label className="toggle-row"><input type="checkbox" checked={props.config.strictNodes} onChange={(event) => props.onSetBoolean('strictNodes', event.target.checked)} /> Strict nodes</label>
      </div>
      <div className="form-grid two-columns compact-gap">
        <label className="field-label">Bridge transport
          <select value={props.config.bridgeTransport} onChange={(event) => props.onTransportChange(event.target.value as BridgeTransport)}>
            <option value="obfs4">obfs4</option>
            <option value="snowflake">snowflake</option>
            <option value="vanilla">vanilla</option>
            <option value="meek">meek</option>
          </select>
        </label>
        <label className="field-label">Bridge file path
          <div className="inline-input-action">
            <input value={props.config.bridgeFilePath} onChange={(event) => props.onSetText('bridgeFilePath', event.target.value)} placeholder="Optional bridge file" />
            <button className="secondary-button" type="button" onClick={props.onChooseBridgeFile}>Browse</button>
          </div>
        </label>
        <label className="field-label">Transport plugin path<input value={props.config.transportPluginPath} onChange={(event) => props.onSetText('transportPluginPath', event.target.value)} placeholder="/opt/homebrew/bin/obfs4proxy" /></label>
        <label className="field-label">Interface name<input value={props.config.interfaceName} onChange={(event) => props.onSetText('interfaceName', event.target.value)} placeholder="en0" /></label>
        <label className="field-label">Exit nodes<input value={props.config.exitNodes} onChange={(event) => props.onSetText('exitNodes', event.target.value)} placeholder="{us},{de}" /></label>
        <label className="field-label">Exclude nodes<input value={props.config.excludeNodes} onChange={(event) => props.onSetText('excludeNodes', event.target.value)} placeholder="{cn},{ru}" /></label>
      </div>
      <label className="field-label">Bridge lines
        <textarea className="code-editor compact-editor" value={props.config.bridgeLines} onChange={(event) => props.onSetText('bridgeLines', event.target.value)} />
      </label>
      <div className="tag-list">
        {props.bridgeValidation.map((detail) => <span key={detail} className={detail.startsWith('No bridge') ? 'tag' : 'tag danger'}>{detail}</span>)}
      </div>
    </Panel>
  );
}

export function BridgeLibraryPanel(props: {
  transport: BridgeTransport;
  bridgeLines: string;
  bridgeValidation: string[];
  bridgeValidationResult: BridgeValidationResult | null;
  bridgeMessage: string;
  savedCount: number;
  onTransportChange: (value: BridgeTransport) => void;
  onChangeBridgeLines: (value: string) => void;
  onValidate: () => void;
  onLoadExample: () => void;
  onClear: () => void;
}) {
  const transports: BridgeTransport[] = ['obfs4', 'snowflake', 'vanilla', 'meek'];
  return (
    <div className="content-grid two-up compact-grid">
      <Panel title="Bridge configuration" subtitle="Backend-driven validation, examples, and saved-bridge workflow.">
        <div className="button-row wrap compact-actions">
          {transports.map((transport) => (
            <button key={transport} className={props.transport === transport ? 'tab-button active' : 'tab-button'} onClick={() => props.onTransportChange(transport)}>{transport}</button>
          ))}
        </div>
        <div className="subpanel compact-top muted mono">{props.bridgeValidation[0] ?? 'Paste one bridge line per line.'}</div>
        <textarea className="code-editor compact-editor" value={props.bridgeLines} onChange={(event) => props.onChangeBridgeLines(event.target.value)} />
        {props.bridgeMessage ? <div className="alert ok">{props.bridgeMessage}</div> : null}
        <BackendErrorCallout issue={issueFromHelperResult(props.bridgeValidationResult)} />
        <div className="button-row wrap compact-actions">
          <button className="secondary-button" onClick={props.onLoadExample}><Download size={16} /> Load example</button>
          <button className="secondary-button" onClick={props.onValidate}><CheckCircle2 size={16} /> Validate & add</button>
          <button className="secondary-button" onClick={props.onClear}><Trash2 size={16} /> Clear</button>
        </div>
      </Panel>
      <Panel title="Saved bridges">
        <div className="pill-row"><StatusPill tone="neutral">{props.savedCount} saved</StatusPill></div>
        {props.bridgeLines.trim() ? <CodeBlock value={props.bridgeLines} /> : <EmptyState>No bridges saved yet. Paste and validate bridge lines above.</EmptyState>}
      </Panel>
    </div>
  );
}
