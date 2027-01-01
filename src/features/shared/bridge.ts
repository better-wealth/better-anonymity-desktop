import type {
  AnonsurfAction,
  AnonsurfCommandRequest,
  AnonsurfStreamRequest,
  AppInfo,
  ApplyAnonsurfPfRequest,
  ApplyAnonsurfPfResult,
  ApplyPfRulesRequest,
  ApplyPfRulesResult,
  BridgeValidationRequest,
  BridgeValidationResult,
  CheckAnonsurfInstallationRequest,
  CheckAnonsurfInstallationResult,
  ChooseFileRequest,
  ChooseFileResult,
  CommandEnvelope,
  CommandRequest,
  ExportTextFilesRequest,
  ExportTextFilesResult,
  HaproxyStatsRequest,
  HaproxyStatsResult,
  ImportAnonsurfBridgesRequest,
  ImportAnonsurfBridgesResult,
  ImportTextBundleRequest,
  ImportTextBundleResult,
  MultitorAction,
  MultitorCommandRequest,
  MultitorStreamRequest,
  NetworkInterfacesResult,
  ProxyTestRequest,
  ProxyTestResult,
  ReadTextFileRequest,
  ReadTextFileResult,
  SaveAnonsurfConfigRequest,
  SaveAnonsurfConfigResult,
  SaveTextFileRequest,
  SaveTextFileResult,
  StreamEvent,
  StreamRequest,
  ToolBackendInfo,
  ValidateAnonsurfConfigRequest,
  ValidateAnonsurfConfigResult,
  ValidateMultitorBundleRequest,
  ValidateMultitorBundleResult,
  VerifyAnonsurfWorkflowRequest,
  VerifyAnonsurfWorkflowResult,
} from '../../../electron/backend/core/ipc-contract.js';

export const PRELOAD_UNAVAILABLE_MESSAGE =
  'Privacy Suite preload bridge unavailable. If you only opened the Vite dev server in a browser, this is expected. Start the Electron window with "npm run dev" and check the Electron console for preload build/runtime errors.';

function getBridge() {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.privacySuite ?? null;
}

function unavailableBackendInfo(tool: 'anonsurf' | 'multitor'): ToolBackendInfo {
  return {
    tool,
    available: false,
    status: 'missing_backend',
    notes: [PRELOAD_UNAVAILABLE_MESSAGE],
    paths: {
      primary: null,
      alternates: [],
    },
    dependencies: [],
  };
}

function unavailableCommandEnvelope(request: Pick<CommandRequest, 'tool' | 'action'>): CommandEnvelope {
  return {
    ok: false,
    tool: request.tool,
    action: request.action,
    timestamp: new Date().toISOString(),
    message: PRELOAD_UNAVAILABLE_MESSAGE,
    warnings: [],
    error: {
      type: 'preload_unavailable',
      title: 'Electron preload bridge unavailable',
      message: PRELOAD_UNAVAILABLE_MESSAGE,
      remediation: [
        'Launch the Electron desktop shell with "npm run dev" instead of using the Vite browser preview alone.',
        'Open the Electron console and fix any preload build/runtime errors before retrying the action.',
      ],
    },
  };
}

function unavailableStructuredResult<T extends object>(result: T): T {
  return result;
}

export function hasPrivacySuiteBridge(): boolean {
  return getBridge() !== null;
}

export function getAppInfo(): Promise<AppInfo> {
  const bridge = getBridge();
  if (bridge) {
    return bridge.getAppInfo();
  }
  return Promise.resolve({
    appName: 'macOS Privacy Suite',
    version: 'dev',
    isPackaged: false,
    platform: typeof navigator === 'undefined' ? 'unknown' : navigator.platform,
    backends: {
      anonsurf: unavailableBackendInfo('anonsurf'),
      multitor: unavailableBackendInfo('multitor'),
    },
  });
}

export function onStreamEvent(listener: (event: StreamEvent) => void): () => void {
  const bridge = getBridge();
  if (!bridge) {
    void listener;
    return () => {};
  }
  return bridge.onStreamEvent(listener);
}

export function runCommand(request: CommandRequest): Promise<CommandEnvelope> {
  const bridge = getBridge();
  if (!bridge) {
    return Promise.resolve(unavailableCommandEnvelope(request));
  }
  return bridge.runCommand(request);
}

export function startStream(request: StreamRequest): Promise<{ sessionId: string }> {
  const bridge = getBridge();
  if (!bridge) {
    return Promise.reject(new Error(PRELOAD_UNAVAILABLE_MESSAGE));
  }
  return bridge.startStream(request);
}

export function stopStream(sessionId: string): Promise<{ ok: boolean }> {
  const bridge = getBridge();
  if (!bridge) {
    void sessionId;
    return Promise.resolve({ ok: false });
  }
  return bridge.stopStream(sessionId);
}

export function runAnonsurfCommand(
  action: AnonsurfAction,
  options: Omit<AnonsurfCommandRequest, 'tool' | 'action'> = {},
): Promise<CommandEnvelope> {
  return runCommand({
    tool: 'anonsurf',
    action,
    ...options,
  } as AnonsurfCommandRequest);
}

export function runMultitorCommand(
  action: MultitorAction,
  options: Omit<MultitorCommandRequest, 'tool' | 'action'> = {},
): Promise<CommandEnvelope> {
  return runCommand({
    tool: 'multitor',
    action,
    ...options,
  } as MultitorCommandRequest);
}

export function startAnonsurfStream(request: Omit<AnonsurfStreamRequest, 'tool'>): Promise<{ sessionId: string }> {
  return startStream({
    tool: 'anonsurf',
    ...request,
  } satisfies AnonsurfStreamRequest);
}

export function startMultitorStream(request: Omit<MultitorStreamRequest, 'tool'>): Promise<{ sessionId: string }> {
  return startStream({
    tool: 'multitor',
    ...request,
  } satisfies MultitorStreamRequest);
}

export function chooseFile(request: ChooseFileRequest): Promise<ChooseFileResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({ canceled: true });
  }
  return bridge.chooseFile(request);
}

export function saveTextFile(request: SaveTextFileRequest): Promise<SaveTextFileResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve(unavailableStructuredResult({
      canceled: true,
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so file dialogs are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.saveTextFile(request);
}

export function exportTextFiles(request: ExportTextFilesRequest): Promise<ExportTextFilesResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve(unavailableStructuredResult({
      canceled: true,
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so file dialogs are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.exportTextFiles(request);
}

export function readTextFile(request: ReadTextFileRequest): Promise<ReadTextFileResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve(unavailableStructuredResult({
      canceled: true,
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so file dialogs are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.readTextFile(request);
}

export function importTextBundle(request: ImportTextBundleRequest): Promise<ImportTextBundleResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve(unavailableStructuredResult({
      canceled: true,
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so file dialogs are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.importTextBundle(request);
}

export function validateAnonsurfConfig(request: ValidateAnonsurfConfigRequest): Promise<ValidateAnonsurfConfigResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({ envelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'config-validate' }) });
  }
  return bridge.validateAnonsurfConfig(request);
}

export function saveAnonsurfConfig(request: SaveAnonsurfConfigRequest): Promise<SaveAnonsurfConfigResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({ envelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'config-save' }) });
  }
  return bridge.saveAnonsurfConfig(request);
}

export function importAnonsurfBridges(request: ImportAnonsurfBridgesRequest): Promise<ImportAnonsurfBridgesResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({ envelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'import-bridges' }) });
  }
  return bridge.importAnonsurfBridges(request);
}

export function checkAnonsurfInstallation(request: CheckAnonsurfInstallationRequest): Promise<CheckAnonsurfInstallationResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({
      backend: unavailableBackendInfo('anonsurf'),
      depsEnvelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'deps' }),
      configEnvelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'config' }),
    });
  }
  return bridge.checkAnonsurfInstallation(request);
}

export function verifyAnonsurfWorkflow(request: VerifyAnonsurfWorkflowRequest): Promise<VerifyAnonsurfWorkflowResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({
      verifyEnvelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'verify' }),
      pfcheckEnvelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'pfcheck' }),
      statusEnvelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'status' }),
    });
  }
  return bridge.verifyAnonsurfWorkflow(request);
}

export function applyAnonsurfPf(request: ApplyAnonsurfPfRequest): Promise<ApplyAnonsurfPfResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({
      envelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'pf-apply' }),
      pfcheckEnvelope: unavailableCommandEnvelope({ tool: 'anonsurf', action: 'pfcheck' }),
    });
  }
  return bridge.applyAnonsurfPf(request);
}

export function validateMultitorBundle(request: ValidateMultitorBundleRequest): Promise<ValidateMultitorBundleResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve({ envelope: unavailableCommandEnvelope({ tool: 'multitor', action: 'validate' }) });
  }
  return bridge.validateMultitorBundle(request);
}

export function getNetworkInterfaces(): Promise<NetworkInterfacesResult> {
  const bridge = getBridge();
  if (!bridge) {
    return Promise.resolve(unavailableStructuredResult({
      interfaces: [],
      detectedDefault: null,
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so backend probes are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.getNetworkInterfaces();
}

export function fetchHaproxyStats(request: HaproxyStatsRequest): Promise<HaproxyStatsResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve(unavailableStructuredResult({
      ok: false,
      url: '',
      fetchedAt: new Date().toISOString(),
      backends: [],
      summary: {
        totalSessions: 0,
        totalBytesIn: 0,
        totalBytesOut: 0,
        healthyBackends: 0,
        totalBackends: 0,
      },
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so backend probes are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.fetchHaproxyStats(request);
}

export function validateBridgeLines(request: BridgeValidationRequest): Promise<BridgeValidationResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve(unavailableStructuredResult({
      ok: false,
      hint: '',
      normalizedLines: [],
      validCount: 0,
      issues: [],
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so backend validation is available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.validateBridgeLines(request);
}

export function runProxyTests(request: ProxyTestRequest): Promise<ProxyTestResult> {
  const bridge = getBridge();
  if (!bridge) {
    void request;
    return Promise.resolve(unavailableStructuredResult({
      ok: false,
      ranAt: new Date().toISOString(),
      entries: [],
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so backend probes are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.runProxyTests(request);
}

export function applyPfRules(request: ApplyPfRulesRequest): Promise<ApplyPfRulesResult> {
  const bridge = getBridge();
  if (!bridge) {
    return Promise.resolve(unavailableStructuredResult({
      ok: false,
      anchorName: request.anchorName ?? 'multitor',
      stagedPath: '',
      applied: false,
      stdout: '',
      stderr: PRELOAD_UNAVAILABLE_MESSAGE,
      error: PRELOAD_UNAVAILABLE_MESSAGE,
      errorCode: 'preload_unavailable',
      errorTitle: 'Electron preload bridge unavailable',
      remediation: [
        'Open the Electron desktop shell so backend PF actions are available.',
        'Check the Electron console for preload build/runtime errors.',
      ],
    }));
  }
  return bridge.applyPfRules(request);
}
