import type { AnonsurfAction, MultitorAction, ToolNamespace } from './ipc-contract.js';

const PRIVILEGED_ACTIONS: Record<ToolNamespace, ReadonlySet<string>> = {
  anonsurf: new Set<AnonsurfAction>([
    'config-init',
    'config-save',
    'import-bridges',
    'init',
    'start',
    'stop',
    'newnym',
    'pfcheck',
    'pf-apply',
  ]),
  multitor: new Set<MultitorAction>([
    'init',
    'kill',
    'install-launchd',
    'uninstall-launchd',
  ]),
};

export function isPrivilegedActionAllowed(tool: ToolNamespace, action: string): boolean {
  return PRIVILEGED_ACTIONS[tool].has(action);
}
