import { RefreshCw } from 'lucide-react';
import { BackendErrorCallout, CodeBlock, EmptyState, MutedText, Notice, Panel, Row, StatusPill, StatusPillRow } from '../../shared/ui';
import type { BackendIssue } from '../../shared/backend-issues';
import type { ToolBackendInfo } from '../../../../electron/backend/core/ipc-contract';

export function InstallPanel(props: {
  platform: string;
  available: boolean;
  preferredEngine: string;
  primaryPath: string;
  backendStatus?: 'ready' | 'missing_backend' | 'missing_dependencies';
  backendNotes?: string[];
  backendDependencies?: Array<{ name: string; found: boolean; path: string | null; requiredFor?: string; optional?: boolean }>;
}) {
  const missingRequired = (props.backendDependencies ?? []).filter((item) => !item.optional && !item.found);
  const optionalMissing = (props.backendDependencies ?? []).filter((item) => item.optional && !item.found);
  return (
    <>
      <Panel title="Merge notes">
        <ul className="checklist">
          <li>Renderer workspace and baseline persistence is now local to the merged app, so IPC stayed stable.</li>
          <li>Structured status and verify payloads still come from the real Multi-Tor backend.</li>
          <li>Generated config files can now be saved one at a time, exported as a bundle with a structured manifest, and re-imported with schema/version checks plus migration hooks for future bundle schemas.</li>
        </ul>
      </Panel>
      <Panel title="Backend metadata + setup guidance">
        <StatusPillRow>
          <StatusPill tone={props.backendStatus === 'ready' ? 'ok' : props.backendStatus === 'missing_dependencies' ? 'warn' : 'danger'}>
            {props.backendStatus === 'ready' ? 'Backend ready' : props.backendStatus === 'missing_dependencies' ? 'Dependencies missing' : 'Backend missing'}
          </StatusPill>
          <StatusPill tone="neutral">{props.preferredEngine || 'Unknown'}</StatusPill>
          <StatusPill tone="neutral">{props.platform || 'Unknown'}</StatusPill>
        </StatusPillRow>
        <Row label="Available" value={props.available ? 'Yes' : 'No'} />
        <Row label="Primary path" value={props.primaryPath || 'Unknown'} mono />
        <Notice tone="warn">{props.backendNotes && props.backendNotes.length > 0 ? props.backendNotes.join(' · ') : null}</Notice>
      </Panel>
      <Panel title="Dependency guidance">
        {(props.backendDependencies ?? []).length > 0 ? (
          <div className="stack">
            {(props.backendDependencies ?? []).map((item) => (
              <div key={item.name} className="list-card">
                <div>
                  <strong>{item.name}</strong>
                  <MutedText>{item.requiredFor || 'Dependency probe'}</MutedText>
                  <MutedText mono>{item.path || 'Not resolved'}</MutedText>
                </div>
                <StatusPill tone={item.found ? 'ok' : item.optional ? 'neutral' : 'danger'}>{item.found ? 'Found' : item.optional ? 'Optional missing' : 'Missing'}</StatusPill>
              </div>
            ))}
            <Notice tone={missingRequired.length > 0 ? 'danger' : 'ok'}>{missingRequired.length > 0 ? `Install required tools before runtime actions: ${missingRequired.map((item) => item.name).join(', ')}.` : 'Required runtime tools are resolved.'}</Notice>
            {optionalMissing.length > 0 ? <MutedText>Optional extras not found: {optionalMissing.map((item) => item.name).join(', ')}.</MutedText> : null}
          </div>
        ) : <EmptyState>No dependency probe available yet.</EmptyState>}
      </Panel>
    </>
  );
}

export function InstallGuideStepsPanel(props: {
  backendInfo?: ToolBackendInfo;
  installIssue?: BackendIssue | null;
  onCheckInstallation: () => void;
  lastCheckedAt?: string;
}) {
  const steps = [
    ['Install Homebrew', '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"', 'brew --version'],
    ['Install Tor', 'brew install tor', 'tor --version'],
    ['Install HAProxy', 'brew install haproxy', 'haproxy -v'],
    ['Install Privoxy', 'brew install privoxy', 'privoxy --version'],
    ['Install obfs4proxy', 'brew install obfs4proxy', 'obfs4proxy --version'],
    ['Install netcat', 'brew install netcat', 'nc -h 2>&1 | head -1'],
    ['Start multitor-macos', 'sudo ./multitor-macos.sh --init 4 --socks-port 9000 --control-port 9900', 'curl --socks5 127.0.0.1:19050 https://check.torproject.org/api/ip'],
  ];
  return (
    <div className="content-grid two-up compact-grid">
      <Panel title="Installation check" subtitle="Verify that Tor and all required tools are installed and accessible." actions={<button className="secondary-button" onClick={props.onCheckInstallation}><RefreshCw size={16} /> Check installation</button>}>
        <BackendErrorCallout issue={props.installIssue ?? null} />
        {(props.backendInfo?.dependencies ?? []).length > 0 ? (
          <StatusPillRow>
            {(props.backendInfo?.dependencies ?? []).map((dependency) => (
              <StatusPill key={dependency.name} tone={dependency.found ? 'ok' : dependency.optional ? 'neutral' : 'danger'}>{dependency.name}</StatusPill>
            ))}
          </StatusPillRow>
        ) : <MutedText>Click “Check installation” to scan for required tools.</MutedText>}
        {props.lastCheckedAt ? <MutedText className="compact-top">Last checked {new Date(props.lastCheckedAt).toLocaleTimeString()}</MutedText> : null}
      </Panel>
      <Panel title="Step-by-step installation">
        <div className="stack">
          {steps.map(([title, command, verify], index) => (
            <div key={title} className="list-card install-step-card">
              <div className="install-step-index">{index + 1}</div>
              <div className="stack compact-gap">
                <strong>{title}</strong>
                <CodeBlock value={command} />
                <MutedText mono>Verify: {verify}</MutedText>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
