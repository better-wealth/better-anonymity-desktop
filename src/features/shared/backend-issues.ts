import type {
  ApplyPfRulesResult,
  BackendError,
  BridgeValidationResult,
  CommandEnvelope,
  ExportTextFilesResult,
  HaproxyStatsResult,
  ImportTextBundleResult,
  NetworkInterfacesResult,
  ProxyTestResult,
  ReadTextFileResult,
  SaveTextFileResult,
  StreamEvent,
} from '../../../electron/backend/core/ipc-contract';

export interface BackendIssue {
  code: string;
  title: string;
  message: string;
  remediation: string[];
  details?: unknown;
}

type HelperResultWithStructuredError =
  | SaveTextFileResult
  | ExportTextFilesResult
  | ReadTextFileResult
  | ImportTextBundleResult
  | NetworkInterfacesResult
  | HaproxyStatsResult
  | BridgeValidationResult
  | ProxyTestResult
  | ApplyPfRulesResult;

const MAP: Record<string, { title: string; remediation: string[] }> = {
  missing_backend: {
    title: 'Backend not found',
    remediation: ['Restore or copy the missing backend files.', 'Refresh the backend scan before retrying this action.'],
  },
  missing_dependencies: {
    title: 'Required tools are missing',
    remediation: ['Install the missing dependencies shown in the install panels.', 'Re-run the install check after installing the required tools.'],
  },
  permission_denied: {
    title: 'Permission or TCC access issue',
    remediation: ['Retry the action and approve any privilege prompts.', 'Grant the required macOS permissions if the action is blocked by TCC.'],
  },
  pf_failure: {
    title: 'PF action failed',
    remediation: ['Check pfctl output in the details section.', 'Retry the action with administrator privileges.'],
  },
  launchctl_failure: {
    title: 'launchctl action failed',
    remediation: ['Check the launchd plist and permissions.', 'Retry after fixing the launchctl issue.'],
  },
  tor_not_running: {
    title: 'Tor is not running',
    remediation: ['Start Tor or initialize the stack first.', 'Retry after the SOCKS and control ports are reachable.'],
  },
  invalid_config: {
    title: 'Configuration is invalid',
    remediation: ['Review the validation output and fix the listed issues.', 'Re-run validation after updating the configuration.'],
  },
  invalid_bridge_input: {
    title: 'Bridge input is invalid',
    remediation: ['Use one bridge line per line in the expected transport format.', 'Validate the bridge lines again after correcting the syntax.'],
  },
  file_io_error: {
    title: 'File access failed',
    remediation: ['Check that the selected path is readable and writable.', 'Try a different file or directory if the current location is restricted.'],
  },
  network_probe_failed: {
    title: 'Network inspection failed',
    remediation: ['Retry the network scan.', 'Check that the required macOS network tools are installed and accessible.'],
  },
  backend_output_error: {
    title: 'Backend returned an unexpected response',
    remediation: ['Open the logs to inspect the backend output.', 'Retry after resolving any backend dependency or permission issues.'],
  },
  parse_error: {
    title: 'Backend response could not be parsed',
    remediation: ['Inspect the backend output for shell errors or non-JSON text.', 'Retry after fixing the underlying backend failure.'],
  },
  command_failed: {
    title: 'Command failed',
    remediation: ['Review the inline error details in this panel.', 'Retry after addressing any dependency, permission, or configuration problems.'],
  },
};

export function issueFromBackendError(error?: BackendError | null, fallbackMessage?: string): BackendIssue | null {
  if (!error && !fallbackMessage) return null;
  const code = error?.type ?? 'command_failed';
  const descriptor = MAP[code] ?? MAP.command_failed;
  return {
    code,
    title: error?.title ?? descriptor.title,
    message: error?.message ?? fallbackMessage ?? 'Command failed.',
    remediation: error?.remediation ?? descriptor.remediation,
    details: error?.details,
  };
}

export function issueFromEnvelope(envelope?: CommandEnvelope | null): BackendIssue | null {
  if (!envelope || envelope.ok) return null;
  return issueFromBackendError(envelope.error, envelope.message);
}

export function issueFromHelperResult(result?: HelperResultWithStructuredError | null): BackendIssue | null {
  if (!result) return null;
  if (!('error' in result) || !result.error) return null;
  const code = result.errorCode ?? 'command_failed';
  const descriptor = MAP[code] ?? MAP.command_failed;
  return {
    code,
    title: result.errorTitle ?? descriptor.title,
    message: result.error,
    remediation: result.remediation ?? descriptor.remediation,
    details: result.details,
  };
}

export function issueFromMessage(message?: string | null, code = 'command_failed'): BackendIssue | null {
  if (!message) return null;
  const descriptor = MAP[code] ?? MAP.command_failed;
  return {
    code,
    title: descriptor.title,
    message,
    remediation: descriptor.remediation,
  };
}


export function issueFromStreamEvent(event?: StreamEvent | null): BackendIssue | null {
  if (!event) return null;
  if (event.payload && !event.payload.ok) {
    return issueFromEnvelope(event.payload);
  }
  if (event.errorCode || event.errorTitle || event.error) {
    const code = event.errorCode ?? 'command_failed';
    const descriptor = MAP[code] ?? MAP.command_failed;
    return {
      code,
      title: event.errorTitle ?? descriptor.title,
      message: event.error ?? 'Stream failed.',
      remediation: event.remediation ?? descriptor.remediation,
      details: event.details,
    };
  }
  return null;
}
