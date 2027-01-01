import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';

const panelProps: Record<string, unknown> = {};

function stubPanel(name: string) {
  return (props: unknown) => {
    panelProps[name] = props;
    return <div>{name}</div>;
  };
}

vi.mock('../panels', () => ({
  DependencyPanel: stubPanel('DependencyPanel'),
  GuideStepsPanel: stubPanel('GuideStepsPanel'),
  InstallNotesPanel: stubPanel('InstallNotesPanel'),
}));

import { GuideTab } from '../tabs/GuideTab';

describe('GuideTab', () => {
  beforeEach(() => {
    Object.keys(panelProps).forEach((key) => delete panelProps[key]);
  });

  it('wires install actions and refresh fan-out into the guide panels', async () => {
    const controller = {
      deps: { items: [{ formula: 'tor', installed: true }] },
      backendInfo: {
        status: 'ready',
        notes: ['All set'],
        dependencies: [{ name: 'tor', found: true, path: '/opt/homebrew/bin/tor' }],
        paths: { primary: '/custom/anonsurf.py' },
      },
      installCheck: { depsEnvelope: { ok: true, message: 'Ready', warnings: [] } },
      busyAction: '',
      handleCheckInstallation: vi.fn(),
      handleInstallDeps: vi.fn(),
      refreshConfig: vi.fn().mockResolvedValue(undefined),
      refreshStatus: vi.fn().mockResolvedValue(undefined),
      refreshDeps: vi.fn().mockResolvedValue(undefined),
      refreshPfcheck: vi.fn().mockResolvedValue(undefined),
      refreshPolicyPreview: vi.fn().mockResolvedValue(undefined),
    };

    const markup = renderToStaticMarkup(<GuideTab controller={controller as never} />);
    expect(markup).toContain('GuideStepsPanel');
    expect(markup).toContain('InstallNotesPanel');

    const guideStepsProps = panelProps.GuideStepsPanel as {
      backendPath: string;
      onCheckInstallation: () => void;
      onInstallMissing: () => void;
    };
    expect(guideStepsProps.backendPath).toBe('/custom/anonsurf.py');
    guideStepsProps.onCheckInstallation();
    guideStepsProps.onInstallMissing();
    expect(controller.handleCheckInstallation).toHaveBeenCalled();
    expect(controller.handleInstallDeps).toHaveBeenCalled();

    const installNotesProps = panelProps.InstallNotesPanel as {
      onRefreshPaths: () => Promise<unknown> | void;
      backendStatus: string;
    };
    expect(installNotesProps.backendStatus).toBe('ready');
    await installNotesProps.onRefreshPaths();
    expect(controller.refreshConfig).toHaveBeenCalled();
    expect(controller.refreshStatus).toHaveBeenCalled();
    expect(controller.refreshDeps).toHaveBeenCalled();
    expect(controller.refreshPfcheck).toHaveBeenCalled();
    expect(controller.refreshPolicyPreview).toHaveBeenCalled();
  });

  it('falls back to the default backend path when the backend probe is unavailable', () => {
    const controller = {
      deps: null,
      backendInfo: null,
      installCheck: null,
      busyAction: '',
      handleCheckInstallation: vi.fn(),
      handleInstallDeps: vi.fn(),
    };

    renderToStaticMarkup(<GuideTab controller={controller as never} />);

    const guideStepsProps = panelProps.GuideStepsPanel as { backendPath: string };
    expect(guideStepsProps.backendPath).toBe('backends/anonsurf/anonsurf.py');
  });
});
