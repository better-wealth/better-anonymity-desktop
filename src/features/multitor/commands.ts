import type { BackendEngine, MultitorCommandRequest } from '../../../electron/backend/core/ipc-contract.js';

export function multitorInitCommand(instances: number, engine: BackendEngine, privileged = false): MultitorCommandRequest {
  return {
    tool: 'multitor',
    action: 'init',
    engine,
    privileged,
    payload: { instances },
  };
}

export function multitorValidateCommand(engine: BackendEngine, externalConfigPath?: string): MultitorCommandRequest {
  return {
    tool: 'multitor',
    action: 'validate',
    engine,
    ...(externalConfigPath ? { payload: { externalConfigPath } } : {}),
  };
}

export function multitorPolicyResolveCommand(engine: BackendEngine, policyName: string): MultitorCommandRequest {
  return {
    tool: 'multitor',
    action: 'policy-resolve',
    engine,
    payload: { policyName },
  };
}

export function multitorInstallLaunchdCommand(engine: BackendEngine, serviceName?: string): MultitorCommandRequest {
  return {
    tool: 'multitor',
    action: 'install-launchd',
    engine,
    privileged: false,
    ...(serviceName ? { payload: { serviceName } } : {}),
  };
}

export function multitorUninstallLaunchdCommand(engine: BackendEngine, serviceName?: string): MultitorCommandRequest {
  return {
    tool: 'multitor',
    action: 'uninstall-launchd',
    engine,
    privileged: false,
    ...(serviceName ? { payload: { serviceName } } : {}),
  };
}

export function multitorGenericCommand(action: Exclude<MultitorCommandRequest['action'], 'init' | 'validate' | 'policy-resolve' | 'install-launchd' | 'uninstall-launchd'>, engine: BackendEngine, args?: string[], privileged = false): MultitorCommandRequest {
  return {
    tool: 'multitor',
    action,
    engine,
    privileged,
    ...(args ? { args } : {}),
  } as MultitorCommandRequest;
}
