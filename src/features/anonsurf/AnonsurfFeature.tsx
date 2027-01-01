import { useCallback, useReducer } from 'react';
import type { AppInfo } from '../../../electron/backend/core/ipc-contract';
import { useAnonsurfController } from './hooks/useAnonsurfController';
import { ANONSURF_TAB_OPTIONS, type AnonsurfTabId } from './hooks/useAnonsurfTabs';
import { AnonsurfTabContent } from './AnonsurfTabContent';
import { anonsurfControllerShellReducer, createInitialAnonsurfControllerShellState } from './state/controller';

export function AnonsurfFeature(props: { appInfo: AppInfo | null }) {
  const [tabState, dispatch] = useReducer(anonsurfControllerShellReducer, undefined, createInitialAnonsurfControllerShellState);
  const controller = useAnonsurfController(props.appInfo);

  const setTab = useCallback((value: AnonsurfTabId) => {
    dispatch({ type: 'setTab', value });
  }, []);

  return (
    <div className="feature-shell anonsurf-shell">
      <div className="feature-nav anonsurf-nav">
        {ANONSURF_TAB_OPTIONS.map((item) => (
          <button key={item.id} className={item.id === tabState.tab ? 'tab-button active' : 'tab-button'} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      <AnonsurfTabContent controller={controller} tab={tabState.tab} />
    </div>
  );
}
