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
} from '../electron/backend/core/ipc-contract.js';

declare global {
  interface Window {
    privacySuite: {
      getAppInfo: () => Promise<AppInfo>;
      runCommand: (request: CommandRequest) => Promise<CommandEnvelope>;
      startStream: (request: StreamRequest) => Promise<{ sessionId: string }>;
      stopStream: (sessionId: string) => Promise<{ ok: boolean }>;
      chooseFile: (request: ChooseFileRequest) => Promise<ChooseFileResult>;
      saveTextFile: (request: SaveTextFileRequest) => Promise<SaveTextFileResult>;
      exportTextFiles: (request: ExportTextFilesRequest) => Promise<ExportTextFilesResult>;
      readTextFile: (request: ReadTextFileRequest) => Promise<ReadTextFileResult>;
      importTextBundle: (request: ImportTextBundleRequest) => Promise<ImportTextBundleResult>;
      validateAnonsurfConfig: (request: ValidateAnonsurfConfigRequest) => Promise<ValidateAnonsurfConfigResult>;
      saveAnonsurfConfig: (request: SaveAnonsurfConfigRequest) => Promise<SaveAnonsurfConfigResult>;
      importAnonsurfBridges: (request: ImportAnonsurfBridgesRequest) => Promise<ImportAnonsurfBridgesResult>;
      checkAnonsurfInstallation: (request: CheckAnonsurfInstallationRequest) => Promise<CheckAnonsurfInstallationResult>;
      verifyAnonsurfWorkflow: (request: VerifyAnonsurfWorkflowRequest) => Promise<VerifyAnonsurfWorkflowResult>;
      applyAnonsurfPf: (request: ApplyAnonsurfPfRequest) => Promise<ApplyAnonsurfPfResult>;
      validateMultitorBundle: (request: ValidateMultitorBundleRequest) => Promise<ValidateMultitorBundleResult>;
      getNetworkInterfaces: () => Promise<NetworkInterfacesResult>;
      fetchHaproxyStats: (request: HaproxyStatsRequest) => Promise<HaproxyStatsResult>;
      validateBridgeLines: (request: BridgeValidationRequest) => Promise<BridgeValidationResult>;
      runProxyTests: (request: ProxyTestRequest) => Promise<ProxyTestResult>;
      applyPfRules: (request: ApplyPfRulesRequest) => Promise<ApplyPfRulesResult>;
      onStreamEvent: (listener: (event: StreamEvent) => void) => () => void;
    };
  }
}

export {};
