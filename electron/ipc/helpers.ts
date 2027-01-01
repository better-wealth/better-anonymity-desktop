import { ipcMain } from 'electron';
import { getAnonsurfBackendInfo, runAnonsurfCommand } from '../backend/anonsurf/service.js';
import type {
  AnonsurfCommandRequest,
  ApplyAnonsurfPfRequest,
  ApplyAnonsurfPfResult,
  BridgeValidationResult,
  CheckAnonsurfInstallationRequest,
  CheckAnonsurfInstallationResult,
  CommandEnvelope,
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

function extractBridgeValidation(envelope: CommandEnvelope): BridgeValidationResult | undefined {
  const successValidation = (envelope.data as { validation?: BridgeValidationResult } | undefined)?.validation;
  if (successValidation) {
    return successValidation;
  }
  const failureValidation = (envelope.error?.details as { validation?: BridgeValidationResult } | undefined)?.validation;
  return failureValidation;
}

async function runAnonsurfWorkflowAction(request: AnonsurfCommandRequest): Promise<CommandEnvelope> {
  return runAnonsurfCommand(request);
}

async function handleValidateAnonsurfConfig(request: ValidateAnonsurfConfigRequest): Promise<ValidateAnonsurfConfigResult> {
  return {
    envelope: await runAnonsurfWorkflowAction({
      tool: 'anonsurf',
      action: 'config-validate',
      profile: request.profile,
      timeoutMs: request.timeoutMs,
      args: inlineTextArgs(request.content),
    }),
  };
}

async function handleSaveAnonsurfConfig(request: SaveAnonsurfConfigRequest): Promise<SaveAnonsurfConfigResult> {
  return {
    envelope: await runAnonsurfWorkflowAction({
      tool: 'anonsurf',
      action: 'config-save',
      profile: request.profile,
      privileged: true,
      timeoutMs: request.timeoutMs,
      payload: { inlineBase64: encodeInlineText(request.content) },
    }),
  };
}

async function handleImportAnonsurfBridges(request: ImportAnonsurfBridgesRequest): Promise<ImportAnonsurfBridgesResult> {
  const requestedTransport = (request.transport ?? '').trim();

  const envelope = await runAnonsurfWorkflowAction({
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

async function handleCheckAnonsurfInstallation(request: CheckAnonsurfInstallationRequest): Promise<CheckAnonsurfInstallationResult> {
  const backend = await getAnonsurfBackendInfo();
  const depsEnvelope = await runAnonsurfWorkflowAction({
    tool: 'anonsurf',
    action: 'deps',
    timeoutMs: request.timeoutMs,
    args: request.installMissing ? ['--install-missing'] : undefined,
  });
  const configEnvelope = await runAnonsurfWorkflowAction({
    tool: 'anonsurf',
    action: 'config',
    profile: request.profile,
    timeoutMs: request.timeoutMs,
  });
  return { backend, depsEnvelope, configEnvelope };
}

async function handleVerifyAnonsurfWorkflow(request: VerifyAnonsurfWorkflowRequest): Promise<VerifyAnonsurfWorkflowResult> {
  const [verifyEnvelope, pfcheckEnvelope, statusEnvelope] = await Promise.all([
    runAnonsurfWorkflowAction({ tool: 'anonsurf', action: 'verify', profile: request.profile, timeoutMs: request.timeoutMs }),
    runAnonsurfWorkflowAction({ tool: 'anonsurf', action: 'pfcheck', profile: request.profile, timeoutMs: request.timeoutMs }),
    runAnonsurfWorkflowAction({ tool: 'anonsurf', action: 'status', profile: request.profile, timeoutMs: request.timeoutMs }),
  ]);
  return { verifyEnvelope, pfcheckEnvelope, statusEnvelope };
}

async function handleApplyAnonsurfPf(request: ApplyAnonsurfPfRequest): Promise<ApplyAnonsurfPfResult> {
  const inlineBase64 = request.content ? encodeInlineText(request.content) : undefined;
  const envelope = await runAnonsurfWorkflowAction({
    tool: 'anonsurf',
    action: 'pf-apply',
    profile: request.profile,
    privileged: true,
    timeoutMs: request.timeoutMs,
    payload: { inlineBase64 },
  });
  const pfcheckEnvelope = await runAnonsurfWorkflowAction({
    tool: 'anonsurf',
    action: 'pfcheck',
    profile: request.profile,
    timeoutMs: request.timeoutMs,
    args: inlineBase64 ? ['--inline-base64', inlineBase64] : undefined,
  });
  return { envelope, pfcheckEnvelope };
}

export function registerHelperIpcHandlers(): void {
  ipcMain.handle('privacy-suite:validate-anonsurf-config', async (_event, request: ValidateAnonsurfConfigRequest) => handleValidateAnonsurfConfig(request));
  ipcMain.handle('privacy-suite:save-anonsurf-config', async (_event, request: SaveAnonsurfConfigRequest) => handleSaveAnonsurfConfig(request));
  ipcMain.handle('privacy-suite:import-anonsurf-bridges', async (_event, request: ImportAnonsurfBridgesRequest) => handleImportAnonsurfBridges(request));
  ipcMain.handle('privacy-suite:check-anonsurf-installation', async (_event, request: CheckAnonsurfInstallationRequest) => handleCheckAnonsurfInstallation(request));
  ipcMain.handle('privacy-suite:verify-anonsurf-workflow', async (_event, request: VerifyAnonsurfWorkflowRequest) => handleVerifyAnonsurfWorkflow(request));
  ipcMain.handle('privacy-suite:apply-anonsurf-pf', async (_event, request: ApplyAnonsurfPfRequest) => handleApplyAnonsurfPf(request));
}
