import { useCallback, useEffect, useState } from 'react';
import type { AppInfo, ToolBackendInfo } from '../../../../electron/backend/core/ipc-contract';
import type { BackendIssue } from '../../shared/backend-issues';
import { issueFromMessage } from '../../shared/backend-issues';
import { getAppInfo } from '../../shared/bridge.js';

export interface UseMultitorInstallOptions {
  appInfo: AppInfo | null;
}

export function useMultitorInstall(options: UseMultitorInstallOptions) {
  const [backendInfo, setBackendInfo] = useState<ToolBackendInfo | null>(options.appInfo?.backends.multitor ?? null);
  const [installIssue, setInstallIssue] = useState<BackendIssue | null>(null);
  const [installCheckedAt, setInstallCheckedAt] = useState('');

  useEffect(() => {
    setBackendInfo(options.appInfo?.backends.multitor ?? null);
  }, [options.appInfo]);

  const refreshInstallCheck = useCallback(async () => {
    try {
      const info = await getAppInfo();
      setBackendInfo(info.backends.multitor ?? null);
      setInstallIssue(null);
      setInstallCheckedAt(new Date().toISOString());
      return info.backends.multitor ?? null;
    } catch (error) {
      const issue = issueFromMessage(error instanceof Error ? error.message : 'Failed to refresh install check.', 'missing_dependencies');
      setInstallIssue(issue);
      return null;
    }
  }, []);

  return {
    backendInfo,
    installCheckedAt,
    installIssue,
    refreshInstallCheck,
    setInstallIssue,
  };
}
