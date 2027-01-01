import path from 'node:path';
import { BrowserWindow } from 'electron';
import { classifyMessage, descriptorForErrorCode } from '../backend/core/error-normalization.js';

export const DEFAULT_IMPORT_MAX_BYTES = 512 * 1024;
export const DEFAULT_IMPORT_TOTAL_MAX_BYTES = 2 * 1024 * 1024;
export const DEFAULT_EXPORT_TOTAL_MAX_BYTES = 2 * 1024 * 1024;
export const DEFAULT_TOOL_TIMEOUT_MS = 15_000;

export function helperErrorFields(code: Parameters<typeof descriptorForErrorCode>[0], message: string, details?: unknown) {
  const descriptor = descriptorForErrorCode(code);
  return {
    error: message,
    errorCode: descriptor.code,
    errorTitle: descriptor.title,
    remediation: descriptor.remediation,
    details,
  };
}

export function classifyHelperFailure(rawMessage: string, details?: unknown) {
  const structured = classifyMessage(rawMessage);
  return {
    error: structured.message,
    errorCode: structured.type,
    errorTitle: structured.title,
    remediation: structured.remediation,
    details: details ?? structured.details,
  };
}

export function getActiveWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? undefined;
}

export function sanitizeRelativeExportPath(input: string): string {
  const normalizedInput = input.replace(/\\/g, '/').trim();
  const normalized = path.posix.normalize(normalizedInput);
  if (!normalized || normalized === '.' || normalized.startsWith('../') || normalized.includes('/../') || path.posix.isAbsolute(normalized)) {
    throw new Error(`Invalid export path: ${input}`);
  }
  return normalized;
}

export function resolveInsideDirectory(rootDirectory: string, relativePath: string): string {
  const safeRelativePath = sanitizeRelativeExportPath(relativePath);
  const resolvedRoot = path.resolve(rootDirectory);
  const resolvedPath = path.resolve(resolvedRoot, safeRelativePath);
  if (resolvedPath !== resolvedRoot && !resolvedPath.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`Refusing to access outside directory: ${relativePath}`);
  }
  return resolvedPath;
}

export function encodeInlineText(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64');
}

export function inlineTextArgs(value: string, flag = '--inline-base64'): string[] {
  return [flag, encodeInlineText(value)];
}
