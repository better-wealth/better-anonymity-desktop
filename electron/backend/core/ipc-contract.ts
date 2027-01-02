export type ToolNamespace = 'anonsurf' | 'multitor';
export type BackendEngine = 'python' | 'bash';
export type PrivilegeMode = 'none' | 'admin';

export type AnonsurfAction =
  | 'config-init'
  | 'config'
  | 'config-save'
  | 'config-validate'
  | 'policy-show'
  | 'import-bridges'
  | 'deps'
  | 'init'
  | 'start'
  | 'stop'
  | 'status'
  | 'verify'
  | 'newnym'
  | 'logs'
  | 'pfcheck'
  | 'pf-apply';

export type MultitorAction =
  | 'validate'
  | 'init'
  | 'status'
  | 'kill'
  | 'new-id'
  | 'verify'
  | 'logs'
  | 'traffic'
  | 'install-launchd'
  | 'uninstall-launchd'
  | 'policy-list'
  | 'policy-resolve'
  | 'config-example';

export type ToolAction = AnonsurfAction | MultitorAction;

export type AnonsurfStreamKind = 'logs' | 'status';
export type MultitorStreamKind = 'logs' | 'status' | 'traffic';
export type StreamKind = AnonsurfStreamKind | MultitorStreamKind;

export interface CommandOptions {
  profile?: string;
  privileged?: boolean;
  engine?: BackendEngine;
  timeoutMs?: number;
}

export interface AnonsurfStartPayload {
  force?: boolean;
}

export interface AnonsurfInitPayload {
  torUser?: string;
}

export interface AnonsurfConfigSavePayload {
  inlineBase64?: string;
  filePath?: string;
}

export interface AnonsurfImportBridgesPayload {
  transport?: string;
  replace?: boolean;
  linesBase64?: string;
  filePath?: string;
}

export interface AnonsurfPfApplyPayload {
  inlineBase64?: string;
  filePath?: string;
}

export type AnonsurfCommandRequest =
  | (CommandOptions & { tool: 'anonsurf'; action: 'start'; engine?: 'python'; payload?: AnonsurfStartPayload })
  | (CommandOptions & { tool: 'anonsurf'; action: 'init'; engine?: 'python'; payload?: AnonsurfInitPayload })
  | (CommandOptions & { tool: 'anonsurf'; action: 'config-save'; engine?: 'python'; payload?: AnonsurfConfigSavePayload })
  | (CommandOptions & { tool: 'anonsurf'; action: 'import-bridges'; engine?: 'python'; payload?: AnonsurfImportBridgesPayload })
  | (CommandOptions & { tool: 'anonsurf'; action: 'pf-apply'; engine?: 'python'; payload?: AnonsurfPfApplyPayload })
  | (CommandOptions & { tool: 'anonsurf'; action: Exclude<AnonsurfAction, 'start' | 'init' | 'config-save' | 'import-bridges' | 'pf-apply'>; engine?: 'python'; args?: string[] });

export interface MultitorInitPayload {
  instances: number;
}

export interface MultitorValidatePayload {
  externalConfigPath?: string;
}

export interface MultitorLaunchdPayload {
  serviceName?: string;
}

export interface MultitorPolicyResolvePayload {
  app?: string;
  host?: string;
  url?: string;
  policyName?: string;
}

export type MultitorCommandRequest =
  | (CommandOptions & { tool: 'multitor'; action: 'init'; payload: MultitorInitPayload })
  | (CommandOptions & { tool: 'multitor'; action: 'validate'; payload?: MultitorValidatePayload })
  | (CommandOptions & { tool: 'multitor'; action: 'install-launchd'; payload?: MultitorLaunchdPayload; privileged?: boolean })
  | (CommandOptions & { tool: 'multitor'; action: 'uninstall-launchd'; payload?: MultitorLaunchdPayload; privileged?: boolean })
  | (CommandOptions & { tool: 'multitor'; action: 'policy-resolve'; payload: MultitorPolicyResolvePayload })
  | (CommandOptions & { tool: 'multitor'; action: Exclude<MultitorAction, 'init' | 'validate' | 'install-launchd' | 'uninstall-launchd' | 'policy-resolve'>; args?: string[] });

export type CommandRequest = AnonsurfCommandRequest | MultitorCommandRequest;

export interface StreamOptions {
  args?: string[];
  profile?: string;
  privileged?: boolean;
  engine?: BackendEngine;
  intervalMs?: number;
}

export interface AnonsurfStreamRequest extends StreamOptions {
  tool: 'anonsurf';
  kind: AnonsurfStreamKind;
  engine?: 'python';
}

export interface MultitorStreamRequest extends StreamOptions {
  tool: 'multitor';
  kind: MultitorStreamKind;
}

export type StreamRequest = AnonsurfStreamRequest | MultitorStreamRequest;

export interface BackendError {
  type: string;
  message: string;
  title?: string;
  remediation?: string[];
  details?: unknown;
}

export interface StructuredErrorFields {
  errorCode?: string;
  errorTitle?: string;
  remediation?: string[];
  details?: unknown;
}

export interface StreamErrorFields extends StructuredErrorFields {
  error?: string;
}

export interface CommandEnvelope<T = unknown> {
  ok: boolean;
  tool: ToolNamespace;
  action: string;
  timestamp: string;
  message: string;
  warnings: string[];
  data?: T;
  error?: BackendError;
  meta?: {
    engine?: BackendEngine;
    exitCode?: number;
    command?: string[];
    elevated?: boolean;
    durationMs?: number;
    sessionId?: string;
  };
}

export interface ToolBackendPaths {
  primary: string | null;
  alternates: string[];
}

export interface BackendDependencyInfo {
  name: string;
  found: boolean;
  path: string | null;
  requiredFor?: string;
  optional?: boolean;
}

export interface ToolBackendInfo {
  tool: ToolNamespace;
  available: boolean;
  engine?: BackendEngine;
  status?: 'ready' | 'missing_backend' | 'missing_dependencies';
  notes?: string[];
  dependencies?: BackendDependencyInfo[];
  paths: ToolBackendPaths;
}

export interface AppInfo {
  appName: string;
  version: string;
  isPackaged: boolean;
  platform: string;
  backends: Record<ToolNamespace, ToolBackendInfo>;
}

export type StreamTransport = 'native' | 'polling';

export interface NativeStreamStartedPayload {
  event: 'stream_started';
  stream: StreamKind;
  profile?: string | null;
  lines?: number;
  instance?: string | null;
}

export interface NativeStatusSnapshotPayload {
  event: 'status_snapshot';
  timestamp: string;
  data?: Record<string, unknown>;
  baseDir?: string;
  summary?: Record<string, unknown>;
  instances?: Array<Record<string, unknown>>;
  policy?: Record<string, unknown> | null;
  message?: string;
}

export interface NativeLogsSnapshotPayload {
  event: 'logs_snapshot';
  timestamp: string;
  data: Record<string, unknown>;
}

export interface NativeTrafficSnapshotPayload {
  event: 'traffic_snapshot';
  timestamp: string;
  rows: Array<Record<string, unknown>>;
}

export interface NativeLogLinePayload {
  event: 'log_line';
  timestamp: string;
  instance: string;
  source: string;
  path: string;
  line: string;
  snapshot?: boolean;
}

export type NativeStreamPayload =
  | NativeStreamStartedPayload
  | NativeStatusSnapshotPayload
  | NativeLogsSnapshotPayload
  | NativeTrafficSnapshotPayload
  | NativeLogLinePayload;

export interface StreamEvent extends StreamErrorFields {
  sessionId: string;
  tool: ToolNamespace;
  kind: StreamKind;
  type: 'started' | 'data' | 'exit' | 'error';
  source: StreamTransport;
  payload?: CommandEnvelope;
  nativePayload?: NativeStreamPayload;
  exitCode?: number;
}

export interface ChooseFileRequest {
  title: string;
  buttonLabel?: string;
  filters?: Array<{
    name: string;
    extensions: string[];
  }>;
}

export interface ChooseFileResult {
  canceled: boolean;
  filePath?: string;
}

export interface SaveTextFileRequest {
  title: string;
  buttonLabel?: string;
  defaultPath?: string;
  defaultFileName?: string;
  filters?: Array<{
    name: string;
    extensions: string[];
  }>;
  content: string;
  overwriteStrategy?: 'replace' | 'backup';
}

export interface SaveTextFileResult extends StructuredErrorFields {
  canceled: boolean;
  filePath?: string;
  bytesWritten?: number;
  backupPath?: string;
  error?: string;
}

export interface ExportTextFileEntry {
  relativePath: string;
  content: string;
}

export interface ExportTextFilesRequest {
  title: string;
  buttonLabel?: string;
  defaultPath?: string;
  suggestedFolderName?: string;
  files: ExportTextFileEntry[];
  overwriteStrategy?: 'replace' | 'backup';
  maxTotalBytes?: number;
}

export interface ExportTextFilesResult extends StructuredErrorFields {
  canceled: boolean;
  directoryPath?: string;
  writtenFiles?: string[];
  backupFiles?: string[];
  totalBytes?: number;
  error?: string;
}

export interface ValidateAnonsurfConfigRequest {
  profile?: string;
  content: string;
  timeoutMs?: number;
}

export interface ValidateAnonsurfConfigResult {
  envelope: CommandEnvelope;
}

export interface SaveAnonsurfConfigRequest {
  profile?: string;
  content: string;
  timeoutMs?: number;
}

export interface SaveAnonsurfConfigResult {
  envelope: CommandEnvelope;
}

export interface ImportAnonsurfBridgesRequest {
  profile?: string;
  transport?: 'obfs4' | 'snowflake' | 'vanilla' | 'meek' | string;
  replace?: boolean;
  lines?: string;
  filePath?: string;
  timeoutMs?: number;
}

export interface ImportAnonsurfBridgesResult {
  envelope: CommandEnvelope;
  validation?: BridgeValidationResult;
}

export interface CheckAnonsurfInstallationRequest {
  installMissing?: boolean;
  profile?: string;
  timeoutMs?: number;
}

export interface CheckAnonsurfInstallationResult {
  backend: ToolBackendInfo;
  depsEnvelope: CommandEnvelope;
  configEnvelope?: CommandEnvelope;
}

export interface VerifyAnonsurfWorkflowRequest {
  profile?: string;
  timeoutMs?: number;
}

export interface VerifyAnonsurfWorkflowResult {
  verifyEnvelope: CommandEnvelope;
  pfcheckEnvelope: CommandEnvelope;
  statusEnvelope: CommandEnvelope;
}

export interface ApplyAnonsurfPfRequest {
  profile?: string;
  content?: string;
  timeoutMs?: number;
}

export interface ApplyAnonsurfPfResult {
  envelope: CommandEnvelope;
  pfcheckEnvelope?: CommandEnvelope;
}

export interface ValidateMultitorBundleRequest {
  engine?: BackendEngine;
  files: ExportTextFileEntry[];
  timeoutMs?: number;
}

export interface ValidateMultitorBundleResult {
  envelope: CommandEnvelope;
}

export interface ReadTextFileRequest {
  title: string;
  buttonLabel?: string;
  filters?: Array<{
    name: string;
    extensions: string[];
  }>;
}

export interface ReadTextFileResult extends StructuredErrorFields {
  canceled: boolean;
  filePath?: string;
  content?: string;
  error?: string;
}

export interface ImportTextBundleRequest {
  title: string;
  buttonLabel?: string;
  defaultPath?: string;
  manifestFileName?: string;
  expectedFiles?: string[];
  maxBytesPerFile?: number;
  maxTotalBytes?: number;
}

export interface ImportedTextFile {
  relativePath: string;
  absolutePath: string;
  content: string;
  byteLength: number;
}

export interface ImportTextBundleResult extends StructuredErrorFields {
  canceled: boolean;
  directoryPath?: string;
  files?: ImportedTextFile[];
  missingFiles?: string[];
  totalBytes?: number;
  error?: string;
}

export interface NetworkInterfaceInfo {
  name: string;
  label: string;
  type: 'wifi' | 'eth' | 'vpn' | 'lo' | 'other';
  status: 'up' | 'down';
  ip: string | null;
  mac: string | null;
  default: boolean;
}

export interface NetworkInterfacesResult extends StructuredErrorFields {
  interfaces: NetworkInterfaceInfo[];
  detectedDefault: string | null;
  error?: string;
}

export interface HaproxyStatsRequest {
  port: number;
  username?: string;
  password?: string;
  timeoutMs?: number;
}

export interface HaproxyBackendStat {
  proxyName: string;
  backendName: string;
  status: string;
  sessions: number;
  bytesIn: number;
  bytesOut: number;
  lastChangeSeconds: number | null;
  raw: Record<string, string>;
}

export interface HaproxyStatsResult extends StructuredErrorFields {
  ok: boolean;
  url: string;
  fetchedAt: string;
  backends: HaproxyBackendStat[];
  summary: {
    totalSessions: number;
    totalBytesIn: number;
    totalBytesOut: number;
    healthyBackends: number;
    totalBackends: number;
  };
  raw?: string;
  error?: string;
}

export interface BridgeValidationRequest {
  transport: 'obfs4' | 'snowflake' | 'vanilla' | 'meek';
  lines: string;
}

export interface BridgeValidationResult extends StructuredErrorFields {
  ok: boolean;
  hint: string;
  normalizedLines: string[];
  validCount: number;
  issues: string[];
  error?: string;
}

export interface ProxyTestEntry {
  key: string;
  label: string;
  ok: boolean;
  command: string;
  summary: string;
  output: string;
}

export interface ProxyTestRequest {
  socksPort: number;
  httpPort?: number | null;
  controlPort: number;
  statsPort: number;
  statsUsername?: string;
  statsPassword?: string;
  timeoutMs?: number;
}

export interface ProxyTestResult extends StructuredErrorFields {
  ok: boolean;
  ranAt: string;
  entries: ProxyTestEntry[];
}

export interface ApplyPfRulesRequest {
  rules: string;
  anchorName?: string;
  apply?: boolean;
  timeoutMs?: number;
}

export interface ApplyPfRulesResult extends StructuredErrorFields {
  ok: boolean;
  anchorName: string;
  stagedPath?: string;
  stagedRules?: string;
  applied: boolean;
  stdout: string;
  stderr: string;
  error?: string;
}
