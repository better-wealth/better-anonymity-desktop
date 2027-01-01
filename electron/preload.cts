import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppInfo,
  ApplyPfRulesRequest,
  ApplyPfRulesResult,
  BridgeValidationRequest,
  BridgeValidationResult,
  ChooseFileRequest,
  ChooseFileResult,
  CommandEnvelope,
  CommandRequest,
  ExportTextFilesRequest,
  ExportTextFilesResult,
  HaproxyStatsRequest,
  HaproxyStatsResult,
  ImportTextBundleRequest,
  ImportTextBundleResult,
  NetworkInterfacesResult,
  ProxyTestRequest,
  ProxyTestResult,
  ReadTextFileRequest,
  ReadTextFileResult,
  SaveTextFileRequest,
  SaveTextFileResult,
  StreamEvent,
  StreamRequest,
  ValidateAnonsurfConfigRequest,
  ValidateAnonsurfConfigResult,
  SaveAnonsurfConfigRequest,
  SaveAnonsurfConfigResult,
  ImportAnonsurfBridgesRequest,
  ImportAnonsurfBridgesResult,
  CheckAnonsurfInstallationRequest,
  CheckAnonsurfInstallationResult,
  VerifyAnonsurfWorkflowRequest,
  VerifyAnonsurfWorkflowResult,
  ApplyAnonsurfPfRequest,
  ApplyAnonsurfPfResult,
  ValidateMultitorBundleRequest,
  ValidateMultitorBundleResult,
} from './backend/core/ipc-contract.js';

const api = {
  getAppInfo(): Promise<AppInfo> {
    return ipcRenderer.invoke('privacy-suite:get-app-info');
  },
  runCommand(request: CommandRequest): Promise<CommandEnvelope> {
    return ipcRenderer.invoke('privacy-suite:run-command', request);
  },
  startStream(request: StreamRequest): Promise<{ sessionId: string }> {
    return ipcRenderer.invoke('privacy-suite:start-stream', request);
  },
  stopStream(sessionId: string): Promise<{ ok: boolean }> {
    return ipcRenderer.invoke('privacy-suite:stop-stream', sessionId);
  },
  chooseFile(request: ChooseFileRequest): Promise<ChooseFileResult> {
    return ipcRenderer.invoke('privacy-suite:choose-file', request);
  },
  saveTextFile(request: SaveTextFileRequest): Promise<SaveTextFileResult> {
    return ipcRenderer.invoke('privacy-suite:save-text-file', request);
  },
  exportTextFiles(request: ExportTextFilesRequest): Promise<ExportTextFilesResult> {
    return ipcRenderer.invoke('privacy-suite:export-text-files', request);
  },
  readTextFile(request: ReadTextFileRequest): Promise<ReadTextFileResult> {
    return ipcRenderer.invoke('privacy-suite:read-text-file', request);
  },
  importTextBundle(request: ImportTextBundleRequest): Promise<ImportTextBundleResult> {
    return ipcRenderer.invoke('privacy-suite:import-text-bundle', request);
  },
  validateAnonsurfConfig(request: ValidateAnonsurfConfigRequest): Promise<ValidateAnonsurfConfigResult> {
    return ipcRenderer.invoke('privacy-suite:validate-anonsurf-config', request);
  },
  saveAnonsurfConfig(request: SaveAnonsurfConfigRequest): Promise<SaveAnonsurfConfigResult> {
    return ipcRenderer.invoke('privacy-suite:save-anonsurf-config', request);
  },
  importAnonsurfBridges(request: ImportAnonsurfBridgesRequest): Promise<ImportAnonsurfBridgesResult> {
    return ipcRenderer.invoke('privacy-suite:import-anonsurf-bridges', request);
  },
  checkAnonsurfInstallation(request: CheckAnonsurfInstallationRequest): Promise<CheckAnonsurfInstallationResult> {
    return ipcRenderer.invoke('privacy-suite:check-anonsurf-installation', request);
  },
  verifyAnonsurfWorkflow(request: VerifyAnonsurfWorkflowRequest): Promise<VerifyAnonsurfWorkflowResult> {
    return ipcRenderer.invoke('privacy-suite:verify-anonsurf-workflow', request);
  },
  applyAnonsurfPf(request: ApplyAnonsurfPfRequest): Promise<ApplyAnonsurfPfResult> {
    return ipcRenderer.invoke('privacy-suite:apply-anonsurf-pf', request);
  },
  validateMultitorBundle(request: ValidateMultitorBundleRequest): Promise<ValidateMultitorBundleResult> {
    return ipcRenderer.invoke('privacy-suite:validate-multitor-bundle', request);
  },
  getNetworkInterfaces(): Promise<NetworkInterfacesResult> {
    return ipcRenderer.invoke('privacy-suite:get-network-interfaces');
  },
  fetchHaproxyStats(request: HaproxyStatsRequest): Promise<HaproxyStatsResult> {
    return ipcRenderer.invoke('privacy-suite:fetch-haproxy-stats', request);
  },
  validateBridgeLines(request: BridgeValidationRequest): Promise<BridgeValidationResult> {
    return ipcRenderer.invoke('privacy-suite:validate-bridge-lines', request);
  },
  runProxyTests(request: ProxyTestRequest): Promise<ProxyTestResult> {
    return ipcRenderer.invoke('privacy-suite:run-proxy-tests', request);
  },
  applyPfRules(request: ApplyPfRulesRequest): Promise<ApplyPfRulesResult> {
    return ipcRenderer.invoke('privacy-suite:apply-pf-rules', request);
  },
  onStreamEvent(listener: (event: StreamEvent) => void): () => void {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: StreamEvent) => {
      listener(payload);
    };
    ipcRenderer.on('privacy-suite:stream-event', wrapped);
    return () => {
      ipcRenderer.removeListener('privacy-suite:stream-event', wrapped);
    };
  },
};

contextBridge.exposeInMainWorld('privacySuite', api);
