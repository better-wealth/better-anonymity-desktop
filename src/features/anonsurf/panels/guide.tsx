import { CheckCircle2, Download, RefreshCw } from 'lucide-react';
import { BackendErrorCallout, CodeBlock, EmptyState, MutedText, Notice, Panel, StatusPill, StatusPillRow } from '../../shared/ui';
import { issueFromEnvelope } from '../../shared/backend-issues';
import type { CheckAnonsurfInstallationResult, CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import type { DependencyData } from '../types';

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
                <MutedText>{item.required_for}</MutedText>
                <MutedText mono>{item.resolved_path || 'Not resolved'}</MutedText>
              </div>
              <StatusPill tone={item.installed ? 'ok' : 'danger'}>{item.installed ? 'Installed' : 'Missing'}</StatusPill>
            </div>
          ))}
        </div>
      ) : <EmptyState>No dependency snapshot yet.</EmptyState>}
    </Panel>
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
      <StatusPillRow>
        <StatusPill tone={props.backendStatus === 'ready' ? 'ok' : props.backendStatus === 'missing_dependencies' ? 'warn' : 'danger'}>
          {props.backendStatus === 'ready' ? 'Ready' : props.backendStatus === 'missing_dependencies' ? 'Dependencies missing' : 'Backend missing'}
        </StatusPill>
      </StatusPillRow>
      <Notice tone="warn">{props.backendNotes && props.backendNotes.length > 0 ? props.backendNotes.join(' · ') : null}</Notice>
      {(props.backendDependencies ?? []).length > 0 ? (
        <div className="stack compact-gap">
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
          <Notice tone={missingRequired.length > 0 ? 'danger' : 'ok'}>{missingRequired.length > 0 ? `Install required tools before privileged actions: ${missingRequired.map((item) => item.name).join(', ')}.` : 'Required backend tools are resolved.'}</Notice>
          {optionalMissing.length > 0 ? <MutedText>Optional extras not found: {optionalMissing.map((item) => item.name).join(', ')}.</MutedText> : null}
        </div>
      ) : <EmptyState>No backend dependency probe available yet.</EmptyState>}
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
          <Notice tone={props.installCheck.depsEnvelope.ok ? 'ok' : 'danger'}>
            {props.installCheck.depsEnvelope.message}
          </Notice>
        ) : null}
        {steps.map((item) => (
          <div key={item.step} className="list-card install-step-card">
            <div className="install-step-index">{item.step}</div>
            <div className="stack compact-gap">
              <strong>{item.title}</strong>
              <MutedText>{item.detail}</MutedText>
              <CodeBlock value={item.command} />
            </div>
          </div>
        ))}
        <StatusPillRow>
          {(props.deps?.items ?? []).map((item) => (
            <StatusPill key={item.formula} tone={item.installed ? 'ok' : 'danger'}>{item.formula}</StatusPill>
          ))}
        </StatusPillRow>
      </div>
    </Panel>
  );
}
