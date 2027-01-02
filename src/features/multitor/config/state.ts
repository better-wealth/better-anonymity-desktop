import type { CommandRequest } from '../../../../electron/backend/core/ipc-contract';
import { BRIDGE_EXAMPLES } from './bridges';

export type BridgeTransport = 'obfs4' | 'snowflake' | 'vanilla' | 'meek';
export type UpstreamProxyType = 'Socks4Proxy' | 'Socks5Proxy' | 'HTTPSProxy';
export type AnonymityLevel = 'performance' | 'balanced' | 'max';
export type GeneratedConfigFileKey = 'config' | 'torrc' | 'haproxy' | 'privoxy' | 'bridges' | 'pf';

export interface GeneratedConfigFile {
  key: GeneratedConfigFileKey;
  name: string;
  language: string;
  description: string;
  content: string;
}

export interface MultitorConfiguratorState {
  instances: number;
  socksBase: number;
  controlBase: number;
  lbPort: number;
  usePrivoxy: boolean;
  privoxyBase: number;
  useBridges: boolean;
  bridgeTransport: BridgeTransport;
  bridgeLines: string;
  bridgeFilePath: string;
  transportPluginPath: string;
  anonymityLevel: AnonymityLevel;
  exitNodes: string;
  excludeNodes: string;
  strictNodes: boolean;
  maxCircuitDirtiness: number;
  newCircuitPeriod: number;
  circuitBuildTimeout: number;
  useLaunchd: boolean;
  enableDnsPort: boolean;
  dnsPortBase: number;
  interfaceName: string;
  enableKillSwitch: boolean;
  useUpstreamProxy: boolean;
  upstreamProxyType: UpstreamProxyType;
  upstreamProxyAddr: string;
  upstreamProxyPort: number;
  upstreamProxyUser: string;
  upstreamProxyPass: string;
  haproxyStatsPort: number;
  haproxyStatsUser: string;
  haproxyStatsPass: string;
}

export interface ImportedConfiguratorStateResult {
  state: MultitorConfiguratorState;
  warnings: string[];
}

export const CURRENT_MULTITOR_CONFIG_SCHEMA = 'multitor-configurator-state@1';
export const MIGRATABLE_MULTITOR_CONFIG_SCHEMAS = ['multitor-configurator-state@2'] as const;

export const ANONYMITY_PRESETS: Record<AnonymityLevel, { maxCircuitDirtiness: number; newCircuitPeriod: number; circuitBuildTimeout: number }> = {
  performance: { maxCircuitDirtiness: 180, newCircuitPeriod: 90, circuitBuildTimeout: 45 },
  balanced: { maxCircuitDirtiness: 60, newCircuitPeriod: 30, circuitBuildTimeout: 30 },
  max: { maxCircuitDirtiness: 20, newCircuitPeriod: 15, circuitBuildTimeout: 20 },
};

export const DEFAULT_MULTITOR_CONFIG: MultitorConfiguratorState = {
  instances: 4,
  socksBase: 19050,
  controlBase: 19150,
  lbPort: 18080,
  usePrivoxy: true,
  privoxyBase: 18110,
  useBridges: false,
  bridgeTransport: 'obfs4',
  bridgeLines: BRIDGE_EXAMPLES.obfs4,
  bridgeFilePath: '',
  transportPluginPath: '',
  anonymityLevel: 'balanced',
  exitNodes: '{us},{de},{nl}',
  excludeNodes: '{cn},{ru},{ir}',
  strictNodes: false,
  maxCircuitDirtiness: 60,
  newCircuitPeriod: 30,
  circuitBuildTimeout: 30,
  useLaunchd: false,
  enableDnsPort: false,
  dnsPortBase: 15353,
  interfaceName: 'en0',
  enableKillSwitch: false,
  useUpstreamProxy: false,
  upstreamProxyType: 'Socks5Proxy',
  upstreamProxyAddr: '127.0.0.1',
  upstreamProxyPort: 1080,
  upstreamProxyUser: '',
  upstreamProxyPass: '',
  haproxyStatsPort: 1936,
  haproxyStatsUser: 'admin',
  haproxyStatsPass: 'admin',
};

export function isGeneratedConfigFileKey(value: unknown): value is GeneratedConfigFileKey {
  return value === 'config' || value === 'torrc' || value === 'haproxy' || value === 'privoxy' || value === 'bridges' || value === 'pf';
}

export function multitorValidateArgs(config: MultitorConfiguratorState, externalConfigPath: string): string[] {
  if (externalConfigPath.trim()) return ['--config', externalConfigPath.trim()];
  const args: string[] = [];
  if (config.usePrivoxy) args.push('--use-privoxy');
  if (config.bridgeFilePath.trim()) args.push('--bridge-file', config.bridgeFilePath.trim());
  if (config.useBridges) args.push('--pluggable-transport', config.bridgeTransport);
  if (config.transportPluginPath.trim()) args.push('--transport-plugin-path', config.transportPluginPath.trim());
  return args;
}

export function multitorInitPreviewRequest(config: MultitorConfiguratorState): CommandRequest {
  return {
    tool: 'multitor',
    action: 'init',
    engine: 'python',
    privileged: false,
    payload: {
      instances: config.instances,
    },
  };
}
