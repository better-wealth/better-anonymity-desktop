import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';

vi.mock('../hooks/useAnonsurfStatus', () => ({
  useAnonsurfStatus: vi.fn(),
}));

vi.mock('../hooks/useAnonsurfConfig', () => ({
  useAnonsurfConfig: vi.fn(),
}));

vi.mock('../hooks/useAnonsurfInstall', () => ({
  useAnonsurfInstall: vi.fn(),
}));

import { useAnonsurfController } from '../hooks/useAnonsurfController';
import { useAnonsurfStatus } from '../hooks/useAnonsurfStatus';
import { useAnonsurfConfig } from '../hooks/useAnonsurfConfig';
import { useAnonsurfInstall } from '../hooks/useAnonsurfInstall';

function renderHook<T>(useHook: () => T): T {
  let value: T | undefined;

  function Harness() {
    value = useHook();
    return <div>hook</div>;
  }

  renderToStaticMarkup(<Harness />);

  if (value === undefined) {
    throw new Error('Hook did not render.');
  }

  return value;
}

describe('useAnonsurfController', () => {
  const mockedUseAnonsurfStatus = vi.mocked(useAnonsurfStatus);
  const mockedUseAnonsurfConfig = vi.mocked(useAnonsurfConfig);
  const mockedUseAnonsurfInstall = vi.mocked(useAnonsurfInstall);

  beforeEach(() => {
    mockedUseAnonsurfStatus.mockReset();
    mockedUseAnonsurfConfig.mockReset();
    mockedUseAnonsurfInstall.mockReset();
  });

  it('composes the status, config, and install hooks and prefers status effective config', () => {
    const statusResult = {
      refreshPfcheck: vi.fn(),
      refreshStatus: vi.fn(),
      refreshVerify: vi.fn(),
      refreshLogs: vi.fn(),
      handleNewnym: vi.fn(),
      handleToggle: vi.fn(),
      handleVerify: vi.fn(),
      isActive: true,
      logs: { stdout: ['line'] },
      logsStream: { streaming: true },
      pfcheck: { checks: { anchor_present_runtime: true } },
      status: {
        effective_config: {
          profile_name: 'status-profile',
        },
        summary: { active: true },
      },
      statusStream: { streaming: false },
      summary: { active: true, tor_ip: '10.0.0.1' },
      verifyData: { health: { ok: true, issue_count: 0, warning_count: 0 } },
    };

    const configResult = {
      bridgeInput: 'bridge line',
      bridgeIssue: null,
      bridgeTransport: 'obfs4',
      bridgeValidation: { ok: true },
      config: {
        effective_config: {
          profile_name: 'config-profile',
        },
      },
      configDirty: false,
      configValidationEnvelope: null,
      editableConfig: 'SocksPort 9050',
      handleApplyPfRules: vi.fn(),
      handleConfigInit: vi.fn(),
      handleConfigSave: vi.fn(),
      handleExportGeneratedFiles: vi.fn(),
      handleImportBridgeFile: vi.fn(),
      handleImportBridgeText: vi.fn(),
      handleInit: vi.fn(),
      handleSaveGeneratedFile: vi.fn(),
      handleValidate: vi.fn(),
      pfApplyMessage: 'pf ok',
      pfIssue: null,
      policyPreview: { lines: ['pass quick'] },
      refreshConfig: vi.fn(),
      refreshPolicyPreview: vi.fn(),
      replaceBridges: true,
      setBridgeInput: vi.fn(),
      setBridgeTransport: vi.fn(),
      setConfigDirty: vi.fn(),
      setEditableConfig: vi.fn(),
      setReplaceBridges: vi.fn(),
    };

    const installResult = {
      backendInfo: { status: 'ready', paths: { primary: '/tmp/anonsurf.py' } },
      deps: { items: [] },
      handleCheckInstallation: vi.fn(),
      handleInstallDeps: vi.fn(),
      installCheck: { depsEnvelope: { ok: true, message: 'ready', warnings: [] } },
      refreshDeps: vi.fn(),
    };

    mockedUseAnonsurfStatus.mockReturnValue(statusResult as never);
    mockedUseAnonsurfConfig.mockReturnValue(configResult as never);
    mockedUseAnonsurfInstall.mockReturnValue(installResult as never);

    const controller = renderHook(() => useAnonsurfController(null));

    expect(controller.activity[0]).toContain('Renderer ready. Waiting for backend state');
    expect(controller.forceStart).toBe(false);
    expect(controller.selectedProfile).toBe('default');
    expect(controller.torUser).toBe('');
    expect(controller.busyAction).toBe('');

    expect(controller.status).toBe(statusResult.status);
    expect(controller.config).toBe(configResult.config);
    expect(controller.backendInfo).toBe(installResult.backendInfo);
    expect(controller.deps).toBe(installResult.deps);
    expect(controller.effectiveConfig).toBe(statusResult.status.effective_config);

    expect(mockedUseAnonsurfStatus).toHaveBeenCalledWith(expect.objectContaining({
      appendActivity: expect.any(Function),
      execute: expect.any(Function),
      forceStart: false,
      selectedProfile: 'default',
      setBackendIssue: expect.any(Function),
      setBusyAction: expect.any(Function),
    }));

    expect(mockedUseAnonsurfConfig).toHaveBeenCalledWith(expect.objectContaining({
      appendActivity: expect.any(Function),
      execute: expect.any(Function),
      refreshPfcheck: statusResult.refreshPfcheck,
      refreshStatus: statusResult.refreshStatus,
      refreshVerify: statusResult.refreshVerify,
      selectedProfile: 'default',
      setSelectedProfile: expect.any(Function),
      torUser: '',
    }));

    expect(mockedUseAnonsurfInstall).toHaveBeenCalledWith(expect.objectContaining({
      appInfo: null,
      appendActivity: expect.any(Function),
      refreshConfig: configResult.refreshConfig,
      refreshPfcheck: statusResult.refreshPfcheck,
      refreshStatus: statusResult.refreshStatus,
      refreshVerify: statusResult.refreshVerify,
      selectedProfile: 'default',
    }));
  });

  it('falls back to config effective config when the status payload does not have one', () => {
    mockedUseAnonsurfStatus.mockReturnValue({
      refreshPfcheck: vi.fn(),
      refreshStatus: vi.fn(),
      refreshVerify: vi.fn(),
      refreshLogs: vi.fn(),
      handleNewnym: vi.fn(),
      handleToggle: vi.fn(),
      handleVerify: vi.fn(),
      isActive: false,
      logs: null,
      logsStream: { streaming: false },
      pfcheck: null,
      status: { summary: { active: false } },
      statusStream: { streaming: false },
      summary: null,
      verifyData: null,
    } as never);

    mockedUseAnonsurfConfig.mockReturnValue({
      bridgeInput: '',
      bridgeIssue: null,
      bridgeTransport: 'direct',
      bridgeValidation: null,
      config: { effective_config: { profile_name: 'config-fallback' } },
      configDirty: false,
      configValidationEnvelope: null,
      editableConfig: '',
      handleApplyPfRules: vi.fn(),
      handleConfigInit: vi.fn(),
      handleConfigSave: vi.fn(),
      handleExportGeneratedFiles: vi.fn(),
      handleImportBridgeFile: vi.fn(),
      handleImportBridgeText: vi.fn(),
      handleInit: vi.fn(),
      handleSaveGeneratedFile: vi.fn(),
      handleValidate: vi.fn(),
      pfApplyMessage: '',
      pfIssue: null,
      policyPreview: null,
      refreshConfig: vi.fn(),
      refreshPolicyPreview: vi.fn(),
      replaceBridges: false,
      setBridgeInput: vi.fn(),
      setBridgeTransport: vi.fn(),
      setConfigDirty: vi.fn(),
      setEditableConfig: vi.fn(),
      setReplaceBridges: vi.fn(),
    } as never);

    mockedUseAnonsurfInstall.mockReturnValue({
      backendInfo: null,
      deps: null,
      handleCheckInstallation: vi.fn(),
      handleInstallDeps: vi.fn(),
      installCheck: null,
      refreshDeps: vi.fn(),
    } as never);

    const controller = renderHook(() => useAnonsurfController(null));

    expect(controller.effectiveConfig).toEqual({ profile_name: 'config-fallback' });
  });
});
