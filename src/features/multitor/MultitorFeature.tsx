import { useCallback, useReducer, type SetStateAction } from 'react';
import type { AppInfo } from '../../../electron/backend/core/ipc-contract';
import { StatusPill } from '../shared/ui';
import type { MultitorConfiguratorState } from './config/state';
import { useMultitorConfigurator } from './hooks/useMultitorConfigurator';
import { useMultitorDashboard } from './hooks/useMultitorDashboard';
import { useMultitorInstall } from './hooks/useMultitorInstall';
import { MULTITOR_TAB_OPTIONS } from './hooks/useMultitorTabs';
import { useMultitorWorkspaces } from './hooks/useMultitorWorkspaces';
import { MultitorTabContent } from './MultitorTabContent';
import { createInitialMultitorFeatureState, multitorFeatureReducer } from './state/reducer';
import type { MultitorTabId } from './hooks/useMultitorTabs';

function backendStatusTone(status?: 'ready' | 'missing_backend' | 'missing_dependencies', available?: boolean) {
  if (available) {
    return 'ok' as const;
  }
  if (status === 'missing_dependencies') {
    return 'warn' as const;
  }
  return 'danger' as const;
}

export function MultitorFeature(props: { appInfo: AppInfo | null }) {
  const [featureState, dispatch] = useReducer(multitorFeatureReducer, undefined, createInitialMultitorFeatureState);
  const { configState, engine, selectedInstance, tab } = featureState;

  const setTab = useCallback((nextTab: MultitorTabId) => {
    dispatch({ type: 'setTab', tab: nextTab });
  }, []);

  const setConfigState = useCallback((update: SetStateAction<MultitorConfiguratorState>) => {
    dispatch({ type: 'setConfigState', update });
  }, []);

  const setConfigText = useCallback((key: keyof MultitorConfiguratorState, value: string) => {
    setConfigState((current) => ({
      ...current,
      [key]: value,
    }));
  }, [setConfigState]);

  const dashboard = useMultitorDashboard({
    configState,
    engine,
    selectedInstance,
    setConfigState,
    setConfigText,
  });

  const configurator = useMultitorConfigurator({
    appVersion: props.appInfo?.version ?? null,
    configState,
    engine,
    runCommand: dashboard.runCommand,
    runRequest: dashboard.runRequest,
    setConfigState,
    statusSnapshot: dashboard.statusSnapshot,
  });

  const install = useMultitorInstall({
    appInfo: props.appInfo,
  });

  const workspaces = useMultitorWorkspaces(dashboard.statusSnapshot, dashboard.statusHistory);
  const backendInfo = install.backendInfo;

  return (
    <div className="feature-shell multitor-shell">
      <div className="tool-layout">
        <aside className="tool-sidebar multitor-sidebar">
          <div className="tool-brand">
            <div className="tool-brand-icon">◈</div>
            <div>
              <div className="tool-brand-title">Multi-Tor</div>
              <div className="eyebrow">macOS configurator v2.0</div>
            </div>
          </div>
          <div className="tool-nav-list">
            {MULTITOR_TAB_OPTIONS.map((item) => (
              <button key={item.id} className={item.id === tab ? 'tool-nav-button active' : 'tool-nav-button'} onClick={() => setTab(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="tool-footer-note">
            <StatusPill tone={backendStatusTone(backendInfo?.status, backendInfo?.available)}>
              {backendInfo?.available ? 'System ready' : backendInfo?.status ?? 'backend unknown'}
            </StatusPill>
            <div className="muted small-text">Original Project ↗</div>
          </div>
        </aside>
        <div className="tool-main">
          <MultitorTabContent
            appInfo={props.appInfo}
            configState={configState}
            dashboard={dashboard}
            configurator={configurator}
            engine={engine}
            install={install}
            setConfigState={setConfigState}
            tab={tab}
            workspaces={workspaces}
          />
        </div>
      </div>
    </div>
  );
}
