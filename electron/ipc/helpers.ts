import { ipcMain } from 'electron';
import { getAnonsurfBackendInfo } from '../backend/anonsurf/service.js';
import type {
  ApplyAnonsurfPfRequest,
  ApplyAnonsurfPfResult,
  BridgeValidationResult,
  CheckAnonsurfInstallationRequest,
  CheckAnonsurfInstallationResult,
  CommandEnvelope,
  CommandRequest,
  ImportAnonsurfBridgesRequest,
  ImportAnonsurfBridgesResult,
  SaveAnonsurfConfigRequest,
  SaveAnonsurfConfigResult,
  ValidateAnonsurfConfigRequest,
  ValidateAnonsurfConfigResult,
  VerifyAnonsurfWorkflowRequest,
  VerifyAnonsurfWorkflowResult,
} from '../backend/core/ipc-contract.js';
import { encodeInlineText, inlineTextArgs } from './support.js';

export interface RegisterHelperIpcHandlersOptions {
  dispatchCommand: (request: CommandRequest) => Promise<CommandEnvelope>;
}

function extractBridgeValidation(envelope: CommandEnvelope): BridgeValidationResult | undefined {
  const successValidation = (envelope.data as { validation?: BridgeValidationResult } | undefined)?.validation;
  if (successValidation) {
    return successValidation;
  }
  const failureValidation = (envelope.error?.details as { validation?: BridgeValidationResult } | undefined)?.validation;
  return failureValidation;
}

async function handleValidateAnonsurfConfig(
  dispatchCommand: RegisterHelperIpcHandlersOptions['dispatchCommand'],
  request: ValidateAnonsurfConfigRequest,
): Promise<ValidateAnonsurfConfigResult> {
  return {
    envelope: await dispatchCommand({
      tool: 'anonsurf',
      action: 'config-validate',
      profile: request.profile,
      timeoutMs: request.timeoutMs,
      args: inlineTextArgs(request.content),
    }),
  };
}

async function handleSaveAnonsurfConfig(
  dispatchCommand: RegisterHelperIpcHandlersOptions['dispatchCommand'],
  request: SaveAnonsurfConfigRequest,
): Promise<SaveAnonsurfConfigResult> {
  return {
    envelope: await dispatchCommand({
      tool: 'anonsurf',
      action: 'config-save',
      profile: request.profile,
      privileged: true,
      timeoutMs: request.timeoutMs,
      payload: { inlineBase64: encodeInlineText(request.content) },
    }),
  };
}

async function handleImportAnonsurfBridges(
  dispatchCommand: RegisterHelperIpcHandlersOptions['dispatchCommand'],
  request: ImportAnonsurfBridgesRequest,
): Promise<ImportAnonsurfBridgesResult> {
  const requestedTransport = (request.transport ?? '').trim();

  const envelope = await dispatchCommand({
    tool: 'anonsurf',
    action: 'import-bridges',
    profile: request.profile,
    privileged: true,
    timeoutMs: request.timeoutMs,
    payload: {
      filePath: request.filePath,
      linesBase64: request.filePath ? undefined : encodeInlineText(request.lines ?? ''),
      replace: request.replace,
      transport: requestedTransport || undefined,
    },
  });

  return { envelope, validation: extractBridgeValidation(envelope) };
}

async function handleCheckAnonsurfInstallation(
  dispatchCommand: RegisterHelperIpcHandlersOptions['dispatchCommand'],
  request: CheckAnonsurfInstallationRequest,
): Promise<CheckAnonsurfInstallationResult> {
  const backend = await getAnonsurfBackendInfo();
  const depsEnvelope = await dispatchCommand({
    tool: 'anonsurf',
    action: 'deps',
    timeoutMs: request.timeoutMs,
    args: request.installMissing ? ['--install-missing'] : undefined,
  });
  const configEnvelope = await dispatchCommand({
    tool: 'anonsurf',
    action: 'config',
    profile: request.profile,
    timeoutMs: request.timeoutMs,
  });
  return { backend, depsEnvelope, configEnvelope };
}

async function handleVerifyAnonsurfWorkflow(
  dispatchCommand: RegisterHelperIpcHandlersOptions['dispatchCommand'],
  request: VerifyAnonsurfWorkflowRequest,
): Promise<VerifyAnonsurfWorkflowResult> {
  const [verifyEnvelope, pfcheckEnvelope, statusEnvelope] = await Promise.all([
    dispatchCommand({ tool: 'anonsurf', action: 'verify', profile: request.profile, timeoutMs: request.timeoutMs }),
    dispatchCommand({ tool: 'anonsurf', action: 'pfcheck', profile: request.profile, timeoutMs: request.timeoutMs }),
    dispatchCommand({ tool: 'anonsurf', action: 'status', profile: request.profile, timeoutMs: request.timeoutMs }),
  ]);
  return { verifyEnvelope, pfcheckEnvelope, statusEnvelope };
}

async function handleApplyAnonsurfPf(
  dispatchCommand: RegisterHelperIpcHandlersOptions['dispatchCommand'],
  request: ApplyAnonsurfPfRequest,
): Promise<ApplyAnonsurfPfResult> {
  const inlineBase64 = request.content ? encodeInlineText(request.content) : undefined;
  const envelope = await dispatchCommand({
    tool: 'anonsurf',
    action: 'pf-apply',
    profile: request.profile,
    privileged: true,
    timeoutMs: request.timeoutMs,
    payload: { inlineBase64 },
  });
  const pfcheckEnvelope = await dispatchCommand({
    tool: 'anonsurf',
    action: 'pfcheck',
    profile: request.profile,
    timeoutMs: request.timeoutMs,
    args: inlineBase64 ? ['--inline-base64', inlineBase64] : undefined,
  });
  return { envelope, pfcheckEnvelope };
}

export function registerHelperIpcHandlers(options: RegisterHelperIpcHandlersOptions): void {
  const { dispatchCommand } = options;
  ipcMain.handle('privacy-suite:validate-anonsurf-config', async (_event, request: ValidateAnonsurfConfigRequest) => handleValidateAnonsurfConfig(dispatchCommand, request));
  ipcMain.handle('privacy-suite:save-anonsurf-config', async (_event, request: SaveAnonsurfConfigRequest) => handleSaveAnonsurfConfig(dispatchCommand, request));
  ipcMain.handle('privacy-suite:import-anonsurf-bridges', async (_event, request: ImportAnonsurfBridgesRequest) => handleImportAnonsurfBridges(dispatchCommand, request));
  ipcMain.handle('privacy-suite:check-anonsurf-installation', async (_event, request: CheckAnonsurfInstallationRequest) => handleCheckAnonsurfInstallation(dispatchCommand, request));
  ipcMain.handle('privacy-suite:verify-anonsurf-workflow', async (_event, request: VerifyAnonsurfWorkflowRequest) => handleVerifyAnonsurfWorkflow(dispatchCommand, request));
  ipcMain.handle('privacy-suite:apply-anonsurf-pf', async (_event, request: ApplyAnonsurfPfRequest) => handleApplyAnonsurfPf(dispatchCommand, request));
}
