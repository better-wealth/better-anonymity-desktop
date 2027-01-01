import { describe, expect, it } from 'vitest';
import type {
  ApplyAnonsurfPfResult,
  ApplyPfRulesResult,
  BridgeValidationResult,
  CheckAnonsurfInstallationResult,
  CommandEnvelope,
  ExportTextFilesResult,
  ImportAnonsurfBridgesResult,
  ImportTextBundleResult,
  ReadTextFileResult,
  SaveTextFileResult,
  VerifyAnonsurfWorkflowResult,
} from '../../../../electron/backend/core/ipc-contract';
import {
  getApplyAnonsurfPfSummary,
  getAppliedPfcheckEnvelope,
  getApplyPfRulesMessage,
  getBridgeImportValidation,
  getBridgeValidationIssues,
  getBridgeValidationLines,
  getBridgeValidationMessage,
  getExportDirectoryPath,
  getExportWrittenFiles,
  getHelperErrorMessage,
  getImportBundleDirectoryPath,
  getImportBundleFiles,
  getImportBundleMissingFiles,
  getInstallationCheckFailedEnvelope,
  getInstallationCheckSummary,
  getReadTextContent,
  getSaveTextFilePath,
  getVerifyWorkflowFailedEnvelope,
  getVerifyWorkflowSummary,
} from '../helper-results';

function envelope<T = unknown>(overrides: Partial<CommandEnvelope<T>> & Pick<CommandEnvelope<T>, 'tool' | 'action' | 'message'>): CommandEnvelope<T> {
  return {
    ok: true,
    timestamp: '2026-04-06T00:00:00.000Z',
    warnings: [],
    ...overrides,
  };
}

describe('helper-results helpers', () => {
  it('extracts save/export/read/import file data', () => {
    const saveResult: SaveTextFileResult = { canceled: false, filePath: '/tmp/file.txt', bytesWritten: 10 };
    const exportResult: ExportTextFilesResult = { canceled: false, directoryPath: '/tmp/out', writtenFiles: ['a.txt'] };
    const readResult: ReadTextFileResult = { canceled: false, filePath: '/tmp/in.txt', content: 'hello' };
    const importResult: ImportTextBundleResult = {
      canceled: false,
      directoryPath: '/tmp/bundle',
      files: [{ relativePath: 'config.json', absolutePath: '/tmp/bundle/config.json', content: '{}', byteLength: 2 }],
      missingFiles: ['torrc'],
      totalBytes: 2,
    };

    expect(getSaveTextFilePath(saveResult)).toBe('/tmp/file.txt');
    expect(getExportDirectoryPath(exportResult)).toBe('/tmp/out');
    expect(getExportWrittenFiles(exportResult)).toEqual(['a.txt']);
    expect(getReadTextContent(readResult)).toBe('hello');
    expect(getImportBundleDirectoryPath(importResult)).toBe('/tmp/bundle');
    expect(getImportBundleFiles(importResult)).toHaveLength(1);
    expect(getImportBundleMissingFiles(importResult)).toEqual(['torrc']);
  });

  it('extracts bridge helper data and summaries', () => {
    const validation: BridgeValidationResult = {
      ok: true,
      hint: 'ok',
      normalizedLines: ['bridge 1'],
      validCount: 1,
      issues: [],
    };
    const importResult: ImportAnonsurfBridgesResult = {
      envelope: envelope({ tool: 'anonsurf', action: 'import-bridges', message: 'imported' }),
      validation,
    };

    expect(getBridgeImportValidation(importResult)).toEqual(validation);
    expect(getBridgeValidationLines(validation)).toEqual(['bridge 1']);
    expect(getBridgeValidationIssues(validation)).toEqual([]);
    expect(getBridgeValidationMessage(validation)).toBe('1 bridge line(s) validated.');
    expect(getBridgeValidationMessage({ ...validation, ok: false, issues: ['bad line'], validCount: 0, normalizedLines: [] })).toBe('bad line');
  });

  it('extracts compound installation workflow summaries', () => {
    const result: CheckAnonsurfInstallationResult = {
      backend: {
        tool: 'anonsurf',
        available: true,
        engine: 'python',
        status: 'ready',
        notes: ['ready'],
        dependencies: [],
        paths: { primary: '/tmp/anonsurf.py', alternates: [] },
      },
      depsEnvelope: envelope({ tool: 'anonsurf', action: 'deps', message: 'deps ok' }),
      configEnvelope: envelope({
        tool: 'anonsurf',
        action: 'config',
        message: 'config ok',
        data: { profile_name: 'default' },
      }),
    };

    const summary = getInstallationCheckSummary<{ profile_name: string }>(result);
    expect(summary?.ok).toBe(true);
    expect(summary?.configData).toEqual({ profile_name: 'default' });
    expect(summary?.messages).toEqual(['deps ok', 'config ok']);
    expect(getInstallationCheckFailedEnvelope(result)).toBeNull();

    const failedResult: CheckAnonsurfInstallationResult = {
      ...result,
      depsEnvelope: envelope({ tool: 'anonsurf', action: 'deps', message: 'deps failed', ok: false }),
    };
    expect(getInstallationCheckFailedEnvelope(failedResult)?.message).toBe('deps failed');
  });

  it('extracts compound verify workflow summaries', () => {
    const result: VerifyAnonsurfWorkflowResult = {
      verifyEnvelope: envelope({ tool: 'anonsurf', action: 'verify', message: 'verify ok', data: { ok: true } }),
      pfcheckEnvelope: envelope({ tool: 'anonsurf', action: 'pfcheck', message: 'pf ok', data: { anchor: 'anonsurf' } }),
      statusEnvelope: envelope({ tool: 'anonsurf', action: 'status', message: 'status ok', data: { summary: { active: true } } }),
    };

    const summary = getVerifyWorkflowSummary<{ ok: boolean }, { anchor: string }, { summary: { active: boolean } }>(result);
    expect(summary?.ok).toBe(true);
    expect(summary?.verifyData).toEqual({ ok: true });
    expect(summary?.pfcheckData).toEqual({ anchor: 'anonsurf' });
    expect(summary?.statusData).toEqual({ summary: { active: true } });
    expect(summary?.messages).toEqual(['verify ok', 'pf ok', 'status ok']);
    expect(getVerifyWorkflowFailedEnvelope(result)).toBeNull();

    const failedResult: VerifyAnonsurfWorkflowResult = {
      ...result,
      statusEnvelope: envelope({ tool: 'anonsurf', action: 'status', message: 'status failed', ok: false }),
    };
    expect(getVerifyWorkflowFailedEnvelope(failedResult)?.action).toBe('status');
  });

  it('extracts pf apply follow-up data and messages', () => {
    const applyResult: ApplyAnonsurfPfResult = {
      envelope: envelope({ tool: 'anonsurf', action: 'pf-apply', message: 'applied' }),
      pfcheckEnvelope: envelope({ tool: 'anonsurf', action: 'pfcheck', message: 'pf ok', data: { anchor: 'ok' } }),
    };
    const pfRulesOk: ApplyPfRulesResult = {
      ok: true,
      anchorName: 'multitor',
      stagedPath: '/tmp/rules.conf',
      applied: true,
      stdout: 'ok',
      stderr: '',
    };
    const pfRulesFail: ApplyPfRulesResult = {
      ok: false,
      anchorName: 'multitor',
      stagedPath: '/tmp/rules.conf',
      applied: false,
      stdout: '',
      stderr: 'permission denied',
      error: 'permission denied',
    };

    expect(getAppliedPfcheckEnvelope(applyResult)?.action).toBe('pfcheck');
    expect(getApplyAnonsurfPfSummary<{ anchor: string }>(applyResult)).toMatchObject({
      ok: true,
      pfcheckData: { anchor: 'ok' },
      messages: ['applied', 'pf ok'],
    });
    expect(getApplyPfRulesMessage(pfRulesOk)).toBe('Applied PF rules via anchor multitor.');
    expect(getApplyPfRulesMessage(pfRulesFail)).toBe('PF apply failed: permission denied');
  });

  it('returns fallback helper errors', () => {
    expect(getHelperErrorMessage({ error: 'boom' })).toBe('boom');
    expect(getHelperErrorMessage(null)).toBe('Helper action failed.');
  });
});
