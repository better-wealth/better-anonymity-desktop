import { Activity, Cable, Compass, FolderCog, Radar, RefreshCw, Shield, TerminalSquare, Wifi, Wrench } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppInfo, StreamEvent } from '../electron/backend/core/ipc-contract';
import { AnonsurfFeature } from './features/anonsurf/AnonsurfFeature';
import { MultitorFeature } from './features/multitor/MultitorFeature';
import { getAppInfo, hasPrivacySuiteBridge, onStreamEvent, PRELOAD_UNAVAILABLE_MESSAGE } from './features/shared/bridge';
import { describeNativeStreamEvent } from './features/shared/stream-events';

type Screen = 'overview' | 'anonsurf' | 'multitor' | 'diagnostics' | 'setup';

const SCREENS: Array<{ id: Screen; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'anonsurf', label: 'Anonsurf' },
  { id: 'multitor', label: 'Multi-Tor' },
  { id: 'diagnostics', label: 'Diagnostics' },
  { id: 'setup', label: 'Project' },
];

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('overview');
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [streamEvents, setStreamEvents] = useState<StreamEvent[]>([]);

  const privacySuiteAvailable = hasPrivacySuiteBridge();
  const isElectronRenderer = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent);

  useEffect(() => {
    if (!privacySuiteAvailable) {
      return;
    }

    void getAppInfo().then(setAppInfo).catch((error) => {
      console.error('Failed to load app info from preload bridge.', error);
    });

    return onStreamEvent((event) => {
      setStreamEvents((current) => [event, ...current].slice(0, 24));
    });
  }, [privacySuiteAvailable]);

  const backendSummary = useMemo(() => {
    if (!appInfo) {
      return [];
    }
    return Object.values(appInfo.backends);
  }, [appInfo]);

  const refreshAppInfo = async () => {
    if (!privacySuiteAvailable) {
      return;
    }
    try {
      setAppInfo(await getAppInfo());
    } catch (error) {
      console.error('Failed to refresh app info.', error);
    }
  };

  const renderBridgeUnavailablePanel = (target: Screen) => {
    const title =
      target === 'overview'
        ? 'Preload bridge unavailable'
        : target === 'setup'
          ? 'Electron bridge required for the project screen'
          : `Electron bridge required for the ${target} screen`;

    return (
      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>{title}</h3>
          </div>
        </div>
        <div className="stack">
          <div className="muted">{PRELOAD_UNAVAILABLE_MESSAGE}</div>
          <ul className="checklist">
            {isElectronRenderer ? (
              <>
                <li>You appear to be inside an Electron window, so the preload script likely failed to build or load.</li>
                <li>Open the Electron console and fix any preload build/runtime errors, then restart <code>npm run dev</code>.</li>
              </>
            ) : (
              <>
                <li>You appear to be in the plain Vite browser preview, which does not have access to the Electron preload bridge.</li>
                <li>Run <code>npm run dev</code> and use the Electron window rather than only the browser tab.</li>
              </>
            )}
          </ul>
        </div>
      </section>
    );
  };

  const mainContent = !privacySuiteAvailable ? renderBridgeUnavailablePanel(screen)
    : screen === 'overview' ? (
      <section className="content-grid two-up">
        <Panel title="System readiness" icon={<Cable size={18} />}>
          <div className="stack">
            {backendSummary.map((backend) => (
              <div key={backend.tool} className="overview-card">
                <div className="instance-title-row">
                  <strong>{backend.tool}</strong>
                  <span className={backend.available ? 'status-pill ok' : backend.status === 'missing_dependencies' ? 'status-pill warn' : 'status-pill danger'}>
                    {backend.available ? backend.engine ?? 'ready' : backend.status === 'missing_dependencies' ? 'deps missing' : 'missing'}
                  </span>
                </div>
                <div className="muted">Primary path: {backend.paths.primary ?? 'not found yet'}</div>
                {backend.notes?.length ? <div className="muted">{backend.notes.join(' · ')}</div> : null}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="What this suite does" icon={<Compass size={18} />}>
          <div className="stack">
            <div className="overview-card">
              <strong>Anonsurf</strong>
              <div className="muted">Routes system traffic through Tor with PF-based controls, bridge import, verification, and guided setup for a one-machine privacy workflow.</div>
            </div>
            <div className="overview-card">
              <strong>Multi-Tor</strong>
              <div className="muted">Runs a local Tor cluster with HAProxy, Privoxy, bridge management, workspace baselines, and exportable config bundles for controlled multi-endpoint testing.</div>
            </div>
          </div>
        </Panel>

        <Panel title="Dependency checks" icon={<Wrench size={18} />}>
          <div className="stack">
            {backendSummary.map((backend) => (
              <div key={`${backend.tool}-deps`} className="overview-card">
                <div className="instance-title-row">
                  <strong>{backend.tool}</strong>
                  <span className={backend.status === 'ready' ? 'status-pill ok' : backend.status === 'missing_dependencies' ? 'status-pill warn' : 'status-pill danger'}>
                    {backend.status ?? (backend.available ? 'ready' : 'missing')}
                  </span>
                </div>
                {backend.dependencies?.length ? (
                  <div className="pill-row">
                    {backend.dependencies.map((dependency) => (
                      <span key={`${backend.tool}-${dependency.name}`} className={dependency.found ? 'status-pill ok' : dependency.optional ? 'status-pill neutral' : 'status-pill danger'}>
                        {dependency.name}
                      </span>
                    ))}
                  </div>
                ) : <div className="muted">No dependency probe available yet.</div>}
                {backend.notes?.length ? <div className="muted">{backend.notes.join(' · ')}</div> : null}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Recommended next steps" icon={<Radar size={18} />}>
          <ul className="checklist">
            <li>Use each tool's Guide or Install panels to resolve any missing dependencies before starting services.</li>
            <li>Use Anonsurf for system-wide privacy routing and verification; use Multi-Tor for local proxy clusters, traffic balancing, and bundle-driven experiments.</li>
            <li>Run verification after config or PF changes so the UI reflects the real backend state rather than only saved editor state.</li>
          </ul>
        </Panel>
      </section>
    ) : screen === 'anonsurf' ? (
      <AnonsurfFeature appInfo={appInfo} />
    ) : screen === 'multitor' ? (
      <MultitorFeature appInfo={appInfo} />
    ) : screen === 'diagnostics' ? (
      <section className="content-grid two-up diagnostics-grid">
        <Panel title="Recent stream events" icon={<Activity size={18} />}>
          <div className="stack">
            {streamEvents.length > 0 ? streamEvents.map((event) => {
              const summary = describeNativeStreamEvent(event);
              return (
                <div key={`${event.sessionId}-${event.type}-${event.kind}-${event.payload?.timestamp ?? ''}`} className="snapshot-row">
                  <div className="instance-title-row">
                    <strong>{event.tool}</strong>
                    <span className="status-pill neutral">{event.kind}</span>
                    <span className="status-pill neutral">{event.type}</span>
                    <span className="status-pill neutral">{event.source}</span>
                    {event.nativePayload ? <span className="status-pill neutral">{event.nativePayload.event}</span> : null}
                  </div>
                  <div className="muted">Session: {event.sessionId}</div>
                  {summary ? <div className="muted">{summary}</div> : null}
                </div>
              );
            }) : <div className="empty-state">No stream traffic yet.</div>}
          </div>
        </Panel>

        <Panel title="App info" icon={<TerminalSquare size={18} />}>
          <CodeBlock value={appInfo ? pretty(appInfo) : '// Loading app info…'} />
        </Panel>
      </section>
    ) : (
      <section className="content-grid two-up">
        <Panel title="About this project" icon={<FolderCog size={18} />}>
          <div className="stack">
            <div className="overview-card">
              <strong>Shared macOS privacy shell</strong>
              <div className="muted">This project combines a system-wide Anonsurf workflow and a local Multi-Tor cluster workflow into one desktop app with shared file handling, setup guidance, validation, and verification surfaces.</div>
            </div>
            <div className="overview-card">
              <strong>Operational model</strong>
              <div className="muted">Anonsurf is best for whole-machine routing through Tor. Multi-Tor is best for local testing, multiple proxy endpoints, HAProxy-backed balancing, and bundle-based iteration.</div>
            </div>
          </div>
        </Panel>

        <Panel title="Current backend locations" icon={<Cable size={18} />}>
          <CodeBlock value={pretty(appInfo?.backends ?? {})} />
        </Panel>

        <Panel title="Safety and setup guidance" icon={<Shield size={18} />}>
          <ul className="checklist">
            <li>Prefer the per-tool setup tabs for dependency remediation, because those panels already reflect real backend probes and local install state.</li>
            <li>PF, launchd, and privileged commands may prompt for elevation. Verify PF state after applying rules and verify Tor reachability after startup.</li>
            <li>Save or export edited configs before major changes so you can compare working and non-working states from the UI.</li>
          </ul>
        </Panel>

        <Panel title="Project structure" icon={<Wifi size={18} />}>
          <div className="stack">
            <div className="overview-card">
              <strong>Backends</strong>
              <div className="muted">The real executables live under <code>backends/anonsurf</code> and <code>backends/multitor</code>.</div>
            </div>
            <div className="overview-card">
              <strong>Feature modules</strong>
              <div className="muted">The active screens live under <code>src/features/anonsurf</code> and <code>src/features/multitor</code>, with the shared shell only responsible for navigation, scanning, and global diagnostics.</div>
            </div>
          </div>
        </Panel>
      </section>
    );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Shield className="brand-icon" />
          <div>
            <div className="eyebrow">Merged desktop shell</div>
            <h1>Better Anonymity Desktop</h1>
          </div>
        </div>

        <nav className="nav-list">
          {SCREENS.map((item) => (
            <button
              key={item.id}
              className={item.id === screen ? 'nav-button active' : 'nav-button'}
              onClick={() => setScreen(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <section className="sidebar-card stack">
          <div>
            <div className="sidebar-card-header">Control plane</div>
            <div className="muted">Unified shell for Anonsurf and Multi-Tor with shared backend workflows.</div>
          </div>
          <div className="pill-row">
            <span className="status-pill ok">Backend-driven</span>
            <span className="status-pill ok">Shared IPC</span>
          </div>
        </section>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="eyebrow">Unified Electron shell + shared IPC</div>
            <h2>
              {screen === 'overview'
                ? 'Overview'
                : screen === 'anonsurf'
                  ? 'Anonsurf control plane'
                  : screen === 'multitor'
                    ? 'Multi-Tor control plane'
                    : screen === 'diagnostics'
                      ? 'Diagnostics and stream telemetry'
                      : 'Project overview and operating guidance'}
            </h2>
          </div>
          <div className="status-row">
            <button className="secondary-button" onClick={() => void refreshAppInfo()}>
              <RefreshCw size={16} /> Refresh backend scan
            </button>
            <span className="status-pill ok">Ready</span>
          </div>
        </header>

        {mainContent}
      </main>
    </div>
  );
}

function Panel(props: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>{props.title}</h3>
        </div>
        {props.icon}
      </div>
      {props.children}
    </section>
  );
}

function CodeBlock(props: { value: string }) {
  return <pre className="code-block">{props.value}</pre>;
}
