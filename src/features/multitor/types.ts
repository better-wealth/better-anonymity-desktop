export interface MultitorStatusInstance {
  name: string;
  role?: string | null;
  notes?: string | null;
  tor: {
    up: boolean;
    pid: number | null;
    socksPort: number;
    controlPort: number;
    logPath: string;
    dataDir: string;
  };
  privoxy: {
    enabled: boolean;
    up: boolean;
    pid: number | null;
    httpPort: number | null;
    logPath: string | null;
  };
  dns: {
    enabled: boolean;
    port: number | null;
  };
}

export interface MultitorPolicyPayload {
  defaultTarget: {
    instance: string;
    protocol: string;
    export_name?: string | null;
  } | null;
  bypassDomains: string[];
  rules: Array<{
    name: string;
    target: {
      instance: string;
      protocol: string;
      export_name?: string | null;
    };
    apps: string[];
    domains: string[];
    urls: string[];
    notes?: string | null;
  }>;
}

export interface MultitorStatusSnapshot {
  event: 'status_snapshot';
  timestamp: string;
  baseDir: string;
  summary: {
    instanceCount: number;
    torUpCount: number;
    torDownCount: number;
    privoxyEnabledCount: number;
    privoxyUpCount: number;
    healthy: boolean;
  };
  instances: MultitorStatusInstance[];
  policy: MultitorPolicyPayload;
  message?: string;
}

export interface MultitorVerifyInstance {
  instance: string;
  ok: boolean;
  via: string;
  port: number | null;
  tor_check: {
    IsTor?: boolean;
    IP?: string;
    [key: string]: unknown;
  } | null;
  ip_text: string | null;
  errors: string[];
}

export interface MultitorVerifyResults {
  event: 'verify_results';
  timestamp: string;
  summary: {
    checkedCount: number;
    okCount: number;
    failedCount: number;
    healthy: boolean;
  };
  instances: MultitorVerifyInstance[];
}

export interface HistoryEntry {
  key: string;
  timestamp: string;
  label: string;
  detail: string;
  state: 'up' | 'down' | 'disabled';
}

export interface BaselineSlot {
  id: string;
  name: string;
  createdAt: string;
  entries: HistoryEntry[];
}

export interface BaselineWorkspace {
  id: string;
  name: string;
  updatedAt: string;
  baselineSlotsByKey: Record<string, BaselineSlot[]>;
  activeBaselineSlotIds: Record<string, string | null>;
}

export interface BaselineStore {
  version: 1;
  updatedAt: string;
  activeWorkspaceId: string;
  workspaces: Record<string, BaselineWorkspace>;
}
