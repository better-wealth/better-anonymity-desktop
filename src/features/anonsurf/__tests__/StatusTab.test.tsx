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
  ActivityPanel: stubPanel('ActivityPanel'),
  CurrentStatePanel: stubPanel('CurrentStatePanel'),
  LogsPanel: stubPanel('LogsPanel'),
  QuickSettingsPanel: stubPanel('QuickSettingsPanel'),
  RuntimeControlsPanel: stubPanel('RuntimeControlsPanel'),
  SecurityChecklistPanel: stubPanel('SecurityChecklistPanel'),
  StatusStoryPanel: stubPanel('StatusStoryPanel'),
  VerifySummaryPanel: stubPanel('VerifySummaryPanel'),
}));

import { StatusTab } from '../tabs/StatusTab';

describe('StatusTab', () => {
  beforeEach(() => {
    Object.keys(panelProps).forEach((key) => delete panelProps[key]);
  });

  it('wires runtime and verify/log controls into the status panels', () => {
    const controller = {
      busyAction: 'starting',
      effectiveConfig: { profile_name: 'privacy-mode' },
      selectedProfile: 'default',
      isActive: true,
      summary: { active: true },
      logsStream: { streaming: true },
      statusStream: { streaming: false },
      handleToggle: vi.fn(),
      handleInit: vi.fn(),
      handleValidate: vi.fn(),
      handleNewnym: vi.fn(),
      backendIssue: null,
      status: { launchd: { loaded: true }, pf: { anchor_present: true } },
      verifyData: { health: { ok: true, issue_count: 0, warning_count: 0 } },
      config: { effective_config: { profile_name: 'fallback' } },
      backendInfo: { paths: { primary: '/tmp/anonsurf.py' } },
      activity: ['hello'],
      logs: { stdout: ['ready'] },
      handleVerify: vi.fn(),
    };

    const markup = renderToStaticMarkup(<StatusTab controller={controller as never} />);
    expect(markup).toContain('RuntimeControlsPanel');
    expect(markup).toContain('VerifySummaryPanel');

    const runtimeProps = panelProps.RuntimeControlsPanel as {
      selectedProfile: string;
      onToggle: () => void;
      onInit: () => void;
      onValidate: () => void;
      onNewnym: () => void;
      logsStreaming: boolean;
      statusStreaming: boolean;
    };
    expect(runtimeProps.selectedProfile).toBe('privacy-mode');
    expect(runtimeProps.logsStreaming).toBe(true);
    expect(runtimeProps.statusStreaming).toBe(false);
    runtimeProps.onToggle();
    runtimeProps.onInit();
    runtimeProps.onValidate();
    runtimeProps.onNewnym();
    expect(controller.handleToggle).toHaveBeenCalled();
    expect(controller.handleInit).toHaveBeenCalled();
    expect(controller.handleValidate).toHaveBeenCalled();
    expect(controller.handleNewnym).toHaveBeenCalled();

    const verifyProps = panelProps.VerifySummaryPanel as {
      onVerify: () => void;
      busyAction: string;
    };
    expect(verifyProps.busyAction).toBe('starting');
    verifyProps.onVerify();
    expect(controller.handleVerify).toHaveBeenCalled();

    const currentStateProps = panelProps.CurrentStatePanel as { backendPath: string };
    expect(currentStateProps.backendPath).toBe('/tmp/anonsurf.py');
  });
});
