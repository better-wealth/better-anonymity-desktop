import { CheckCircle2, FolderOpen, Import, RefreshCw, Save, Shield, FileText } from 'lucide-react';
import { BackendErrorCallout, CodeBlock, EmptyState, JsonBlock, MutedText, Notice, Panel, Row, StatusPill } from '../../shared/ui';
import type { BridgeValidationResult, CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import type { BackendIssue } from '../../shared/backend-issues';
import { issueFromEnvelope } from '../../shared/backend-issues';
import type { ConfigData, NetworkServiceState, PfCheckData, PolicyShowData, StatusData } from '../types';
import { CheckTile, IssueBlock, TagList } from './shared';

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
          <Shield size={16} /> Verify
        </button>
      </div>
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
      <MutedText>Current editor size: {props.editableConfig.length} chars</MutedText>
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
        <Notice tone={props.bridgeValidation ? (props.bridgeValidation.ok ? 'ok' : 'danger') : 'neutral'}>{props.bridgeValidation ? (props.bridgeValidation.ok ? `Validated ${props.bridgeValidation.validCount} bridge line(s).` : props.bridgeValidation.issues.join(' ')) : null}</Notice>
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
      <Notice tone="ok">{props.pfApplyMessage}</Notice>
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
        <JsonBlock value={props.config?.paths ?? {}} />
      </Panel>
    </div>
  );
}
