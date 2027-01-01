import { DEFAULT_MULTITOR_CONFIG } from '../config/state';
import { createEmptyWorkspace, defaultStore } from '../storage';
import { MULTITOR_TAB_OPTIONS } from '../hooks/useMultitorTabs';
import { createInitialMultitorFeatureState, createInitialMultitorWorkspaceState, multitorFeatureReducer, multitorWorkspaceReducer } from '../state/reducer';
import { selectActiveWorkspace, selectBaselineSlotsByKey, selectLiveEntriesByKey, selectMultitorInstanceArgs } from '../state/selectors';

describe('multitorFeatureReducer', () => {
  it('updates tab and config state via reducer actions', () => {
    let state = createInitialMultitorFeatureState();

    state = multitorFeatureReducer(state, { type: 'setTab', tab: MULTITOR_TAB_OPTIONS[3].id });
    state = multitorFeatureReducer(state, {
      type: 'setConfigState',
      update: (current) => ({
        ...current,
        instances: current.instances + 2,
      }),
    });

    expect(state.tab).toBe('bridge-config');
    expect(state.configState.instances).toBe(DEFAULT_MULTITOR_CONFIG.instances + 2);
  });

  it('builds selected-instance args through the selector', () => {
    const state = multitorFeatureReducer(createInitialMultitorFeatureState(), {
      type: 'setSelectedInstance',
      selectedInstance: ' exit-2 ',
    });

    expect(selectMultitorInstanceArgs(state)).toEqual(['-i', 'exit-2']);
  });
});

describe('multitorWorkspaceReducer and selectors', () => {
  it('creates and switches workspaces through reducer actions', () => {
    let state = createInitialMultitorWorkspaceState(defaultStore());

    state = multitorWorkspaceReducer(state, { type: 'createWorkspace', id: 'team-a', name: 'Team A' });
    state = multitorWorkspaceReducer(state, { type: 'switchWorkspace', id: 'team-a' });

    expect(selectActiveWorkspace(state).name).toBe('Team A');
    expect(state.store.activeWorkspaceId).toBe('team-a');
  });

  it('saves a frozen baseline slot and exposes it through selectors', () => {
    const seededStore = {
      ...defaultStore(),
      workspaces: {
        default: createEmptyWorkspace(),
      },
    };

    let state = createInitialMultitorWorkspaceState(seededStore);
    state = multitorWorkspaceReducer(state, {
      type: 'freezeKey',
      key: 'exit-1',
      entries: [
        {
          key: 'exit-1',
          timestamp: '2026-04-06T00:00:00.000Z',
          label: 'Tor up',
          detail: 'SOCKS 19050',
          state: 'up',
        },
      ],
    });
    state = multitorWorkspaceReducer(state, {
      type: 'saveFrozenToBaseline',
      key: 'exit-1',
      slotId: 'slot-1',
      slotName: 'Known good',
      createdAt: '2026-04-06T00:00:00.000Z',
    });

    expect(selectBaselineSlotsByKey(state)['exit-1']?.[0]?.name).toBe('Known good');
    expect(selectActiveWorkspace(state).activeBaselineSlotIds['exit-1']).toBe('slot-1');
  });

  it('derives live entries from status history snapshots', () => {
    const snapshot1 = {
      event: 'status_snapshot' as const,
      timestamp: '2026-04-06T00:00:00.000Z',
      baseDir: '/tmp/multitor',
      summary: {
        instanceCount: 1,
        torUpCount: 1,
        torDownCount: 0,
        privoxyEnabledCount: 1,
        privoxyUpCount: 1,
        healthy: true,
      },
      policy: {
        defaultTarget: null,
        bypassDomains: [],
        rules: [],
      },
      instances: [
        {
          name: 'exit-1',
          role: 'exit',
          tor: {
            up: true,
            pid: 123,
            socksPort: 19050,
            controlPort: 19150,
            logPath: '/tmp/tor.log',
            dataDir: '/tmp/tor',
          },
          privoxy: {
            enabled: true,
            up: true,
            pid: 456,
            httpPort: 18110,
            logPath: '/tmp/privoxy.log',
          },
          dns: {
            enabled: false,
            port: null,
          },
        },
      ],
    };

    const liveEntries = selectLiveEntriesByKey(snapshot1, [snapshot1]);

    expect(liveEntries['exit-1']).toHaveLength(1);
    expect(liveEntries['exit-1']?.[0]?.label).toContain('exit-1');
    expect(liveEntries['exit-1']?.[0]?.detail).toContain('SOCKS 19050');
  });
});
