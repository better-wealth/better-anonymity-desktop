import type { AnonsurfCommandRequest } from '../../../electron/backend/core/ipc-contract.js';

export function anonsurfStartCommand(profile: string | undefined, force = false): AnonsurfCommandRequest {
  return {
    tool: 'anonsurf',
    action: 'start',
    privileged: true,
    ...(profile ? { profile } : {}),
    payload: { force },
  };
}

export function anonsurfInitCommand(profile: string | undefined, torUser?: string): AnonsurfCommandRequest {
  return {
    tool: 'anonsurf',
    action: 'init',
    privileged: true,
    ...(profile ? { profile } : {}),
    ...(torUser ? { payload: { torUser } } : {}),
  };
}

export function anonsurfConfigSaveCommand(profile: string | undefined, inlineBase64: string): AnonsurfCommandRequest {
  return {
    tool: 'anonsurf',
    action: 'config-save',
    profile,
    privileged: true,
    payload: { inlineBase64 },
  };
}

export function anonsurfImportBridgesCommand(profile: string | undefined, transport: string | undefined, replace: boolean, source: { filePath?: string; linesBase64?: string }): AnonsurfCommandRequest {
  return {
    tool: 'anonsurf',
    action: 'import-bridges',
    privileged: true,
    ...(profile ? { profile } : {}),
    payload: {
      transport,
      replace,
      ...source,
    },
  };
}

export function anonsurfPfApplyCommand(profile: string | undefined, inlineBase64?: string): AnonsurfCommandRequest {
  return {
    tool: 'anonsurf',
    action: 'pf-apply',
    privileged: true,
    ...(profile ? { profile } : {}),
    ...(inlineBase64 ? { payload: { inlineBase64 } } : {}),
  };
}
