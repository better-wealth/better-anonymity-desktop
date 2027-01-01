export interface ProfileInfo {
  name: string;
  description: string;
}

export interface PolicyPreset {
  name: string;
  mode: string;
  bypass_entries: string[];
  torify_entries: string[];
  bypass_targets: string[];
  torify_targets: string[];
  warnings: string[];
}

export interface EffectiveConfig {
  config_path: string;
  profile_name: string;
  default_profile: string;
  transparent_tcp: boolean;
  force_takeover: boolean;
  set_dns: boolean;
  set_socks_proxy: boolean;
  bridge_enabled: boolean;
  bridge_transport: string;
  bridge_lines: string[];
  client_transport_plugin: string;
  policy_name: string;
  policy: PolicyPreset | null;
  check_url: string;
}

export interface ValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export interface ListenerState {
  port: number;
  reachable: boolean;
}

export interface NetworkServiceState {
  name: string;
  dns: string[];
  socks: Record<string, string>;
}

export interface StatusData {
  summary: {
    initialized: boolean;
    active: boolean;
    tor_user: string | null;
    transparent_tcp: boolean;
    profile_name: string;
    socks_listener: boolean;
    control_listener: boolean;
    tor_is_tor: boolean | null;
    tor_ip: string | null;
  };
  state: Record<string, unknown>;
  listeners: Record<string, ListenerState>;
  launchd: {
    loaded: boolean;
    returncode: number;
    raw: string;
  };
  pf: {
    nat: string;
    rules: string;
    info: string;
    anchor_present: boolean;
  };
  network_services: NetworkServiceState[];
  tor_check: Record<string, unknown> | null;
  effective_config: EffectiveConfig;
}

export interface VerifyData {
  health: {
    ok: boolean;
    issue_count: number;
    warning_count: number;
  };
  issues: string[];
  warnings: string[];
  snapshot: StatusData;
}

export interface LogFileTail {
  path: string;
  exists: boolean;
  size?: number;
  tail: string[];
}

export interface LogsData {
  files: {
    tor_log: LogFileTail;
    stdout_log: LogFileTail;
    stderr_log: LogFileTail;
  };
}

export interface ConfigData {
  paths: Record<string, string>;
  config_path: string;
  config_exists: boolean;
  raw_config: string;
  profiles: ProfileInfo[];
  policies: string[];
  selected_profile_description: string;
  effective_config: EffectiveConfig;
  validation: ValidationReport;
  state: Record<string, unknown>;
  torrc: string;
  pf_anchor: string;
  plist_exists: boolean;
  pf_conf_contains_anchor: boolean;
}

export interface PolicyShowData {
  profile_name: string;
  policy: PolicyPreset;
  validation: ValidationReport;
}

export interface PfCheckData {
  checks: {
    pf_conf_has_anchor_block: boolean;
    anchor_file_exists: boolean;
    anchor_present_runtime: boolean;
    transparent_mode_requested: boolean;
    policy_name: string;
  };
  pf_status: {
    nat: string;
    rules: string;
    info: string;
    anchor_present: boolean;
  };
  effective_config: EffectiveConfig;
  validation: ValidationReport;
}

export interface DependencyItem {
  formula: string;
  binary: string;
  installed: boolean;
  resolved_path: string | null;
  required_for: string;
}

export interface DependencyData {
  brew_path: string | null;
  all_installed: boolean;
  items: DependencyItem[];
}
