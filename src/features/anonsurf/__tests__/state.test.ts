import {
  anonsurfControllerShellReducer,
  createInitialAnonsurfControllerShellState,
} from '../state/controller';
import { anonsurfStatusReducer, createInitialAnonsurfStatusState } from '../state/status';
import { anonsurfConfigReducer, createInitialAnonsurfConfigState } from '../state/config';
import { anonsurfInstallReducer, createInitialAnonsurfInstallState } from '../state/install';

describe('anonsurf controller reducers', () => {
  it('updates controller shell state through reducer actions', () => {
    let state = createInitialAnonsurfControllerShellState();

    state = anonsurfControllerShellReducer(state, { type: 'setSelectedProfile', value: 'travel' });
    state = anonsurfControllerShellReducer(state, { type: 'setTorUser', value: 'tor' });
    state = anonsurfControllerShellReducer(state, { type: 'setForceStart', value: true });

    expect(state.selectedProfile).toBe('travel');
    expect(state.torUser).toBe('tor');
    expect(state.forceStart).toBe(true);
  });

  it('stores status/config/install slices via their reducers', () => {
    const statusState = anonsurfStatusReducer(createInitialAnonsurfStatusState(), {
      type: 'setStatus',
      value: { summary: { active: true } } as never,
    });
    const configState = anonsurfConfigReducer(createInitialAnonsurfConfigState(), {
      type: 'setBridgeTransport',
      value: 'snowflake',
    });
    const installState = anonsurfInstallReducer(createInitialAnonsurfInstallState(null), {
      type: 'setBackendInfo',
      value: { status: 'ready', available: true, paths: { primary: '/tmp/anonsurf.py' } } as never,
    });

    expect(statusState.status?.summary?.active).toBe(true);
    expect(configState.bridgeTransport).toBe('snowflake');
    expect(installState.backendInfo?.status).toBe('ready');
  });
});
