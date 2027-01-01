import type {
  ApplyAnonsurfPfResult,
  ApplyPfRulesResult,
  BridgeValidationResult,
  CheckAnonsurfInstallationResult,
  CommandEnvelope,
  ExportTextFilesResult,
  ImportAnonsurfBridgesResult,
  ImportTextBundleResult,
  ImportedTextFile,
  ReadTextFileResult,
  SaveTextFileResult,
  ToolBackendInfo,
  VerifyAnonsurfWorkflowResult,
} from '../../../electron/backend/core/ipc-contract';
import { getCommandPayload } from './command-results';

type StructuredHelperResult = {
  error?: string;
  errorCode?: string;
  errorTitle?: string;
  remediation?: string[];
  details?: unknown;
};

export interface InstallationCheckSummary<TConfig = unknown> {
  backend: ToolBackendInfo;
  depsEnvelope: CommandEnvelope;
  configEnvelope: CommandEnvelope | null;
  failedEnvelope: CommandEnvelope | null;
  configData: TConfig | null;
  ok: boolean;
  messages: string[];
}

export interface VerifyWorkflowSummary<TVerify = unknown, TPfcheck = unknown, TStatus = unknown> {
  verifyEnvelope: CommandEnvelope;
  pfcheckEnvelope: CommandEnvelope;
  statusEnvelope: CommandEnvelope;
  failedEnvelope: CommandEnvelope | null;
  verifyData: TVerify | null;
  pfcheckData: TPfcheck | null;
  statusData: TStatus | null;
  ok: boolean;
  messages: string[];
}

export interface ApplyPfHelperSummary<TPfcheck = unknown> {
  envelope: CommandEnvelope;
  pfcheckEnvelope: CommandEnvelope | null;
  failedEnvelope: CommandEnvelope | null;
  pfcheckData: TPfcheck | null;
  ok: boolean;
  messages: string[];
}

function getEnvelopeMessages(envelopes: Array<CommandEnvelope | null | undefined>): string[] {
  return envelopes.flatMap((envelope) => (envelope?.message ? [envelope.message] : []));
}

function getFailedEnvelope(envelopes: Array<CommandEnvelope | null | undefined>): CommandEnvelope | null {
  return envelopes.find((envelope) => envelope && !envelope.ok) ?? null;
}

export function getHelperErrorMessage(result?: StructuredHelperResult | null, fallback = 'Helper action failed.'): string {
  return result?.error ?? fallback;
}

export function getSaveTextFilePath(result?: SaveTextFileResult | null): string | null {
  return result?.canceled ? null : result?.filePath ?? null;
}

export function getExportDirectoryPath(result?: ExportTextFilesResult | null): string | null {
  return result?.canceled ? null : result?.directoryPath ?? null;
}

export function getExportWrittenFiles(result?: ExportTextFilesResult | null): string[] {
  return result?.writtenFiles ?? [];
}

export function getReadTextContent(result?: ReadTextFileResult | null): string | null {
  return result?.canceled ? null : typeof result?.content === 'string' ? result.content : null;
}

export function getImportBundleDirectoryPath(result?: ImportTextBundleResult | null): string | null {
  return result?.canceled ? null : result?.directoryPath ?? null;
}

export function getImportBundleFiles(result?: ImportTextBundleResult | null): ImportedTextFile[] {
  return result?.files ?? [];
}

export function getImportBundleMissingFiles(result?: ImportTextBundleResult | null): string[] {
  return result?.missingFiles ?? [];
}

export function getBridgeImportValidation(result?: ImportAnonsurfBridgesResult | null): BridgeValidationResult | null {
  return result?.validation ?? null;
}

export function getBridgeValidationLines(result?: BridgeValidationResult | null): string[] {
  return result?.normalizedLines ?? [];
}

export function getBridgeValidationIssues(result?: BridgeValidationResult | null): string[] {
  return result?.issues ?? [];
}

export function getBridgeValidationMessage(result?: BridgeValidationResult | null): string {
  if (!result) {
    return 'Bridge validation failed.';
  }
  if (result.ok) {
    return `${result.validCount} bridge line(s) validated.`;
  }
  const issues = getBridgeValidationIssues(result);
  if (issues.length > 0) {
    return issues.join(' · ');
  }
  if (result.hint.trim()) {
    return result.hint;
  }
  return getHelperErrorMessage(result, 'Bridge validation failed.');
}

export function getInstallationCheckSummary<TConfig = unknown>(result?: CheckAnonsurfInstallationResult | null): InstallationCheckSummary<TConfig> | null {
  if (!result) {
    return null;
  }
  const configEnvelope = result.configEnvelope ?? null;
  const failedEnvelope = getFailedEnvelope([result.depsEnvelope, configEnvelope]);
  return {
    backend: result.backend,
    depsEnvelope: result.depsEnvelope,
    configEnvelope,
    failedEnvelope,
    configData: getCommandPayload<TConfig>(configEnvelope),
    ok: !failedEnvelope,
    messages: getEnvelopeMessages([result.depsEnvelope, configEnvelope]),
  };
}

export function getInstallationCheckFailedEnvelope(result?: CheckAnonsurfInstallationResult | null): CommandEnvelope | null {
  return getInstallationCheckSummary(result)?.failedEnvelope ?? null;
}

export function getVerifyWorkflowSummary<TVerify = unknown, TPfcheck = unknown, TStatus = unknown>(
  result?: VerifyAnonsurfWorkflowResult | null,
): VerifyWorkflowSummary<TVerify, TPfcheck, TStatus> | null {
  if (!result) {
    return null;
  }
  const failedEnvelope = getFailedEnvelope([result.verifyEnvelope, result.pfcheckEnvelope, result.statusEnvelope]);
  return {
    verifyEnvelope: result.verifyEnvelope,
    pfcheckEnvelope: result.pfcheckEnvelope,
    statusEnvelope: result.statusEnvelope,
    failedEnvelope,
    verifyData: getCommandPayload<TVerify>(result.verifyEnvelope),
    pfcheckData: getCommandPayload<TPfcheck>(result.pfcheckEnvelope),
    statusData: getCommandPayload<TStatus>(result.statusEnvelope),
    ok: !failedEnvelope,
    messages: getEnvelopeMessages([result.verifyEnvelope, result.pfcheckEnvelope, result.statusEnvelope]),
  };
}

export function getVerifyWorkflowFailedEnvelope(result?: VerifyAnonsurfWorkflowResult | null): CommandEnvelope | null {
  return getVerifyWorkflowSummary(result)?.failedEnvelope ?? null;
}

export function getAppliedPfcheckEnvelope(result?: ApplyAnonsurfPfResult | null): CommandEnvelope | null {
  return result?.pfcheckEnvelope ?? null;
}

export function getApplyAnonsurfPfSummary<TPfcheck = unknown>(result?: ApplyAnonsurfPfResult | null): ApplyPfHelperSummary<TPfcheck> | null {
  if (!result) {
    return null;
  }
  const pfcheckEnvelope = result.pfcheckEnvelope ?? null;
  const failedEnvelope = getFailedEnvelope([result.envelope, pfcheckEnvelope]);
  return {
    envelope: result.envelope,
    pfcheckEnvelope,
    failedEnvelope,
    pfcheckData: getCommandPayload<TPfcheck>(pfcheckEnvelope),
    ok: !failedEnvelope,
    messages: getEnvelopeMessages([result.envelope, pfcheckEnvelope]),
  };
}

export function getApplyAnonsurfPfFailedEnvelope(result?: ApplyAnonsurfPfResult | null): CommandEnvelope | null {
  return getApplyAnonsurfPfSummary(result)?.failedEnvelope ?? null;
}

export function getApplyPfRulesMessage(result?: ApplyPfRulesResult | null): string {
  if (!result) {
    return 'PF apply failed: unknown error';
  }
  if (result.ok) {
    return `Applied PF rules via anchor ${result.anchorName}.`;
  }
  return `PF apply failed: ${result.error ?? (result.stderr || 'unknown error')}`;
}
