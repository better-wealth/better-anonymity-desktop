import type { BackendError } from './ipc-contract.js';

export type StructuredErrorCode =
  | 'missing_backend'
  | 'missing_dependencies'
  | 'permission_denied'
  | 'pf_failure'
  | 'launchctl_failure'
  | 'tor_not_running'
  | 'invalid_config'
  | 'invalid_bridge_input'
  | 'file_io_error'
  | 'network_probe_failed'
  | 'backend_output_error'
  | 'parse_error'
  | 'command_failed';

export interface StructuredErrorDescriptor {
  code: StructuredErrorCode;
  title: string;
  remediation: string[];
}

const DESCRIPTORS: Record<StructuredErrorCode, StructuredErrorDescriptor> = {
  missing_backend: {
    code: 'missing_backend',
    title: 'Backend not found',
    remediation: ['Confirm the backend script exists under backends/anonsurf or backends/multitor.', 'Refresh the backend scan after copying or restoring the backend files.'],
  },
  missing_dependencies: {
    code: 'missing_dependencies',
    title: 'Required tools are missing',
    remediation: ['Install the missing dependencies shown in the panel.', 'Re-run the install check after installing the required tools.'],
  },
  permission_denied: {
    code: 'permission_denied',
    title: 'Permission or TCC access issue',
    remediation: ['Retry the action and approve any macOS privilege prompts.', 'Grant Terminal/Electron the required Full Disk Access or automation permissions if needed.'],
  },
  pf_failure: {
    code: 'pf_failure',
    title: 'PF firewall action failed',
    remediation: ['Check that pfctl is installed and available.', 'Retry the action with administrator privileges and review the PF output details.'],
  },
  launchctl_failure: {
    code: 'launchctl_failure',
    title: 'launchctl action failed',
    remediation: ['Check the launchd plist path and permissions.', 'Run the install or refresh workflow again after fixing launchctl issues.'],
  },
  tor_not_running: {
    code: 'tor_not_running',
    title: 'Tor service is not running',
    remediation: ['Start Tor or initialize the tool stack first.', 'Verify the SOCKS, control, and stats ports are reachable before retrying.'],
  },
  invalid_config: {
    code: 'invalid_config',
    title: 'Configuration is invalid',
    remediation: ['Review the validation output and fix the listed configuration issues.', 'Re-run validation after updating the generated or external config file.'],
  },
  invalid_bridge_input: {
    code: 'invalid_bridge_input',
    title: 'Bridge input is invalid',
    remediation: ['Use one bridge line per line in the expected transport format.', 'Validate the bridge lines again after correcting the syntax.'],
  },
  file_io_error: {
    code: 'file_io_error',
    title: 'File access failed',
    remediation: ['Check that the selected file or folder is readable and writable.', 'Retry the action with a different path if the current location is restricted.'],
  },
  network_probe_failed: {
    code: 'network_probe_failed',
    title: 'Network inspection failed',
    remediation: ['Retry the network scan.', 'Check that the required macOS networking tools are installed and accessible.'],
  },
  backend_output_error: {
    code: 'backend_output_error',
    title: 'Backend returned an unexpected response',
    remediation: ['Open the log panels to inspect the raw backend output.', 'Retry the action after confirming dependencies and permissions are satisfied.'],
  },
  parse_error: {
    code: 'parse_error',
    title: 'Backend response could not be parsed',
    remediation: ['Review the raw backend output for non-JSON text or shell errors.', 'Retry after fixing the underlying backend failure.'],
  },
  command_failed: {
    code: 'command_failed',
    title: 'Command failed',
    remediation: ['Review the inline error details in this panel.', 'Retry after addressing any dependency, permission, or configuration problems.'],
  },
};

export function descriptorForErrorCode(code?: string): StructuredErrorDescriptor {
  if (!code) {
    return DESCRIPTORS.command_failed;
  }
  return DESCRIPTORS[(code as StructuredErrorCode)] ?? DESCRIPTORS.command_failed;
}

export function createBackendError(code: StructuredErrorCode, message: string, details?: unknown): BackendError {
  const descriptor = descriptorForErrorCode(code);
  return {
    type: descriptor.code,
    title: descriptor.title,
    message,
    remediation: descriptor.remediation,
    details,
  };
}

export function classifyMessage(rawMessage: string): BackendError {
  const message = rawMessage.trim() || 'Command failed.';
  const lower = message.toLowerCase();
  if (/(full disk access|operation not permitted|not authorized|permission denied|administrator privileges|tcc)/i.test(message)) {
    return createBackendError('permission_denied', message);
  }
  if (/(pfctl|anchor|packet filter|pf )/i.test(message)) {
    return createBackendError('pf_failure', message);
  }
  if (/launchctl|launchd|plist/i.test(message)) {
    return createBackendError('launchctl_failure', message);
  }
  if (/missing.*(tor|haproxy|privoxy|curl|nc|python|pfctl|launchctl|networksetup|scutil)|install required tools|not found/i.test(lower)) {
    return createBackendError('missing_dependencies', message);
  }
  if (/(socks|control port|connection refused|tor is not running|tor not running|bootstrap)/i.test(lower)) {
    return createBackendError('tor_not_running', message);
  }
  if (/bridge/i.test(lower)) {
    return createBackendError('invalid_bridge_input', message);
  }
  if (/config|validation/i.test(lower)) {
    return createBackendError('invalid_config', message);
  }
  return createBackendError('command_failed', message);
}
