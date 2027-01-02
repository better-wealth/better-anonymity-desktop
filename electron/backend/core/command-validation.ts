import type {
  AnonsurfCommandRequest,
  BackendError,
  CommandRequest,
  MultitorCommandRequest,
  StreamRequest,
} from './ipc-contract.js';
import { createBackendError } from './error-normalization.js';
import { isPrivilegedActionAllowed } from './privileged-allowlist.js';

const ANONSURF_ACTIONS = new Set([
  'config-init', 'config', 'config-save', 'config-validate', 'policy-show', 'import-bridges', 'deps', 'init', 'start', 'stop', 'status', 'verify', 'newnym', 'logs', 'pfcheck', 'pf-apply',
]);

const MULTITOR_ACTIONS = new Set([
  'validate', 'init', 'status', 'kill', 'new-id', 'verify', 'logs', 'traffic', 'install-launchd', 'uninstall-launchd', 'policy-list', 'policy-resolve', 'config-example',
]);

const ANONSURF_STREAMS = new Set(['logs', 'status']);
const MULTITOR_STREAMS = new Set(['logs', 'status', 'traffic']);
const PROFILE_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

function invalid(message: string, details?: unknown): BackendError {
  return createBackendError('command_failed', message, details);
}

function validateProfile(profile: unknown): BackendError | null {
  if (profile === undefined) return null;
  if (typeof profile !== 'string' || !PROFILE_PATTERN.test(profile)) {
    return invalid('Profile must match ^[a-zA-Z0-9._-]{1,64}$.', { profile });
  }
  return null;
}

function validateArgs(args: string[] | undefined, subject: string): BackendError | null {
  if (!args) return null;
  if (!Array.isArray(args)) return invalid(`${subject} arguments must be provided as an array of strings.`);
  if (args.length > 64) return invalid(`${subject} arguments exceed the maximum supported length.`, { count: args.length });
  const firstBad = args.find((item) => typeof item !== 'string' || item.length > 4_096);
  if (typeof firstBad !== 'undefined') return invalid(`${subject} arguments must be strings under 4096 characters.`, { value: firstBad });
  return null;
}

function validateStringField(value: unknown, label: string, maxLength = 4096): BackendError | null {
  if (value === undefined) return null;
  if (typeof value !== 'string') return invalid(`${label} must be a string.`);
  if (value.length > maxLength) return invalid(`${label} must be under ${maxLength} characters.`, { valueLength: value.length });
  return null;
}

function validateBooleanField(value: unknown, label: string): BackendError | null {
  if (value === undefined) return null;
  return typeof value === 'boolean' ? null : invalid(`${label} must be a boolean.`);
}

function validateAnonsurfPayload(request: AnonsurfCommandRequest): BackendError | null {
  switch (request.action) {
    case 'start':
      return validateBooleanField(request.payload?.force, 'anonsurf.start.force');
    case 'init':
      return validateStringField(request.payload?.torUser, 'anonsurf.init.torUser', 128);
    case 'config-save': {
      const payload = request.payload ?? {};
      if (!payload.inlineBase64 && !payload.filePath) return invalid('anonsurf.config-save requires inlineBase64 or filePath.');
      return validateStringField(payload.inlineBase64, 'anonsurf.config-save.inlineBase64', 512_000)
        ?? validateStringField(payload.filePath, 'anonsurf.config-save.filePath', 1024);
    }
    case 'import-bridges': {
      const payload = request.payload ?? {};
      if (!payload.linesBase64 && !payload.filePath) return invalid('anonsurf.import-bridges requires linesBase64 or filePath.');
      return validateStringField(payload.transport, 'anonsurf.import-bridges.transport', 64)
        ?? validateBooleanField(payload.replace, 'anonsurf.import-bridges.replace')
        ?? validateStringField(payload.linesBase64, 'anonsurf.import-bridges.linesBase64', 512_000)
        ?? validateStringField(payload.filePath, 'anonsurf.import-bridges.filePath', 1024);
    }
    case 'pf-apply':
      return validateStringField(request.payload?.inlineBase64, 'anonsurf.pf-apply.inlineBase64', 512_000)
        ?? validateStringField(request.payload?.filePath, 'anonsurf.pf-apply.filePath', 1024);
    default:
      return validateArgs((request as { args?: string[] }).args, `${request.tool}:${request.action}`);
  }
}

function validateMultitorPayload(request: MultitorCommandRequest): BackendError | null {
  switch (request.action) {
    case 'init': {
      const instances = request.payload?.instances;
      if (!Number.isInteger(instances) || instances < 1 || instances > 64) {
        return invalid('multitor.init.instances must be an integer between 1 and 64.', { instances });
      }
      return null;
    }
    case 'validate':
      return validateStringField(request.payload?.externalConfigPath, 'multitor.validate.externalConfigPath', 1024);
    case 'install-launchd':
    case 'uninstall-launchd':
      return validateStringField(request.payload?.serviceName, `multitor.${request.action}.serviceName`, 128);
    case 'policy-resolve': {
      const payload = request.payload ?? {};
      const hasTarget = Boolean(payload.app?.trim() || payload.host?.trim() || payload.url?.trim() || payload.policyName?.trim());
      if (!hasTarget) return invalid('multitor.policy-resolve requires at least one of app, host, or url.');
      return validateStringField(payload.app, 'multitor.policy-resolve.app', 128)
        ?? validateStringField(payload.host, 'multitor.policy-resolve.host', 256)
        ?? validateStringField(payload.url, 'multitor.policy-resolve.url', 2048)
        ?? validateStringField(payload.policyName, 'multitor.policy-resolve.policyName', 128);
    }
    default:
      return validateArgs((request as { args?: string[] }).args, `${request.tool}:${request.action}`);
  }
}

export function validateCommandRequest(request: CommandRequest): BackendError | null {
  const allowedActions = request.tool === 'anonsurf' ? ANONSURF_ACTIONS : MULTITOR_ACTIONS;
  if (!allowedActions.has(request.action)) return invalid(`Action ${request.action} is not valid for tool ${request.tool}.`, { tool: request.tool, action: request.action });
  const profileError = validateProfile(request.profile);
  if (profileError) return profileError;
  if (request.tool === 'anonsurf' && request.engine && request.engine !== 'python') return invalid('Anonsurf only supports the python backend engine.', { engine: request.engine });
  if (request.privileged && !isPrivilegedActionAllowed(request.tool, request.action)) return invalid(`Action ${request.action} is not allowed to run with elevated privileges.`, { tool: request.tool, action: request.action });
  if (request.timeoutMs !== undefined && (!Number.isFinite(request.timeoutMs) || request.timeoutMs <= 0 || request.timeoutMs > 300_000)) return invalid('timeoutMs must be a positive number below 300000.', { timeoutMs: request.timeoutMs });
  return request.tool === 'anonsurf' ? validateAnonsurfPayload(request) : validateMultitorPayload(request);
}

export function validateStreamRequest(request: StreamRequest): BackendError | null {
  const allowedKinds = request.tool === 'anonsurf' ? ANONSURF_STREAMS : MULTITOR_STREAMS;
  if (!allowedKinds.has(request.kind)) return invalid(`Stream kind ${request.kind} is not valid for tool ${request.tool}.`, { tool: request.tool, kind: request.kind });
  const profileError = validateProfile(request.profile);
  if (profileError) return profileError;
  if (request.tool === 'anonsurf' && request.engine && request.engine !== 'python') return invalid('Anonsurf streams only support the python backend engine.', { engine: request.engine });
  if (request.intervalMs !== undefined && (!Number.isFinite(request.intervalMs) || request.intervalMs < 500 || request.intervalMs > 60_000)) return invalid('intervalMs must be between 500 and 60000.', { intervalMs: request.intervalMs });
  return validateArgs(request.args, `${request.tool}:${request.kind}`);
}
