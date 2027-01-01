import {
  DEFAULT_MULTITOR_CONFIG,
  type AnonymityLevel,
  type BridgeTransport,
  type ImportedConfiguratorStateResult,
  type MultitorConfiguratorState,
  type UpstreamProxyType,
} from './state';

function getRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}

function firstFiniteNumber(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function firstBooleanLike(...values: unknown[]): boolean | null {
  for (const value of values) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized in { '1': 1, true: 1, yes: 1, on: 1 }) return true;
      if (normalized in { '0': 1, false: 1, no: 1, off: 1 }) return false;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (value === 1) return true;
      if (value === 0) return false;
    }
  }
  return null;
}

function parseNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function parseString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function parseBooleanLike(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (value === '1' || value.toLowerCase() === 'true') return true;
    if (value === '0' || value.toLowerCase() === 'false') return false;
  }
  return fallback;
}

function parseBridgeTransport(value: unknown, fallback: BridgeTransport): BridgeTransport {
  return value === 'obfs4' || value === 'snowflake' || value === 'vanilla' || value === 'meek' ? value : fallback;
}

function parseAnonymityLevel(value: unknown, fallback: AnonymityLevel): AnonymityLevel {
  return value === 'performance' || value === 'balanced' || value === 'max' ? value : fallback;
}

function parseUpstreamProxyType(value: unknown, fallback: UpstreamProxyType): UpstreamProxyType {
  return value === 'Socks4Proxy' || value === 'Socks5Proxy' || value === 'HTTPSProxy' ? value : fallback;
}

export function importConfiguratorStateFromConfigJson(
  content: string,
  fallback: MultitorConfiguratorState = DEFAULT_MULTITOR_CONFIG,
): ImportedConfiguratorStateResult {
  const warnings: string[] = [];

  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const runtime = parsed.runtime && typeof parsed.runtime === 'object'
      ? parsed.runtime as Record<string, unknown>
      : {};
    const upstreamProxy = runtime.upstream_proxy && typeof runtime.upstream_proxy === 'object'
      ? runtime.upstream_proxy as Record<string, unknown>
      : null;
    const instanceOverrides = Array.isArray(parsed.instance_overrides)
      ? parsed.instance_overrides as Array<Record<string, unknown>>
      : [];
    const firstInstance = instanceOverrides[0] ?? {};
    const torOpts = firstInstance.tor_opts && typeof firstInstance.tor_opts === 'object'
      ? firstInstance.tor_opts as Record<string, unknown>
      : {};

    if (instanceOverrides.length === 0) {
      warnings.push('config.json did not include instance_overrides, so some runtime fields used defaults.');
    }

    const importedState: MultitorConfiguratorState = {
      ...fallback,
      instances: instanceOverrides.length > 0 ? instanceOverrides.length : fallback.instances,
      socksBase: parseNumber(firstInstance.socks_port, fallback.socksBase),
      controlBase: parseNumber(firstInstance.control_port, fallback.controlBase),
      usePrivoxy: parseBooleanLike(runtime.use_privoxy, fallback.usePrivoxy),
      privoxyBase: parseNumber(firstInstance.privoxy_port, fallback.privoxyBase),
      useBridges: Boolean(runtime.pluggable_transport || runtime.bridge_file),
      bridgeTransport: parseBridgeTransport(runtime.pluggable_transport, fallback.bridgeTransport),
      bridgeLines: fallback.bridgeLines,
      bridgeFilePath: parseString(runtime.bridge_file, fallback.bridgeFilePath),
      transportPluginPath: parseString(runtime.transport_plugin_path, fallback.transportPluginPath),
      anonymityLevel: parseAnonymityLevel(fallback.anonymityLevel, fallback.anonymityLevel),
      exitNodes: parseString(torOpts.ExitNodes, fallback.exitNodes),
      excludeNodes: parseString(torOpts.ExcludeNodes, fallback.excludeNodes),
      strictNodes: parseBooleanLike(torOpts.StrictNodes, fallback.strictNodes),
      maxCircuitDirtiness: parseNumber(Number(torOpts.MaxCircuitDirtiness), fallback.maxCircuitDirtiness),
      newCircuitPeriod: parseNumber(Number(torOpts.NewCircuitPeriod), fallback.newCircuitPeriod),
      circuitBuildTimeout: parseNumber(Number(torOpts.CircuitBuildTimeout), fallback.circuitBuildTimeout),
      useLaunchd: parseBooleanLike(runtime.use_launchd, fallback.useLaunchd),
      enableDnsPort: firstInstance.dns_port !== null && firstInstance.dns_port !== undefined,
      dnsPortBase: parseNumber(firstInstance.dns_port, fallback.dnsPortBase),
      interfaceName: fallback.interfaceName,
      enableKillSwitch: parseBooleanLike(runtime.enable_kill_switch, fallback.enableKillSwitch),
      useUpstreamProxy: Boolean(upstreamProxy),
      upstreamProxyType: parseUpstreamProxyType(upstreamProxy?.type, fallback.upstreamProxyType),
      upstreamProxyAddr: parseString(upstreamProxy?.addr, fallback.upstreamProxyAddr),
      upstreamProxyPort: parseNumber(upstreamProxy?.port, fallback.upstreamProxyPort),
      upstreamProxyUser: parseString(upstreamProxy?.user, fallback.upstreamProxyUser),
      upstreamProxyPass: parseString(upstreamProxy?.pass, fallback.upstreamProxyPass),
      lbPort: fallback.lbPort,
      haproxyStatsPort: fallback.haproxyStatsPort,
      haproxyStatsUser: fallback.haproxyStatsUser,
      haproxyStatsPass: fallback.haproxyStatsPass,
    };

    return { state: importedState, warnings };
  } catch (error) {
    return {
      state: fallback,
      warnings: [error instanceof Error ? `Could not parse config.json: ${error.message}` : 'Could not parse config.json.'],
    };
  }
}

export function importConfiguratorStateFromConfigJsonV2(
  content: string,
  fallback: MultitorConfiguratorState = DEFAULT_MULTITOR_CONFIG,
): ImportedConfiguratorStateResult {
  const warnings: string[] = [];

  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const runtime = getRecord(parsed.runtime) ?? {};
    const ports = getRecord(runtime.ports) ?? {};
    const privoxy = getRecord(runtime.privoxy) ?? {};
    const dns = getRecord(runtime.dns) ?? {};
    const bridges = getRecord(runtime.bridges) ?? {};
    const launchd = getRecord(runtime.launchd) ?? {};
    const network = getRecord(runtime.network) ?? {};
    const lb = getRecord(runtime.loadBalancer) ?? getRecord(runtime.load_balancer) ?? {};
    const haproxyStats = getRecord(runtime.haproxyStats) ?? getRecord(runtime.haproxy_stats) ?? getRecord(lb.stats) ?? {};
    const upstreamProxy = getRecord(runtime.upstreamProxy) ?? getRecord(runtime.upstream_proxy) ?? {};
    const routing = getRecord(parsed.routing) ?? {};
    const circuits = getRecord(parsed.circuits) ?? {};

    const instances = firstFiniteNumber(parsed.instanceCount, runtime.instanceCount, runtime.instance_count);
    const socksBase = firstFiniteNumber(ports.socksBase, ports.socks_base, ports.socksBasePort, ports.socks_base_port);
    const controlBase = firstFiniteNumber(ports.controlBase, ports.control_base, ports.controlBasePort, ports.control_base_port);
    const lbPort = firstFiniteNumber(lb.port, runtime.lbPort, runtime.lb_port);
    const privoxyBase = firstFiniteNumber(privoxy.basePort, privoxy.base_port);
    const dnsPortBase = firstFiniteNumber(dns.basePort, dns.base_port);
    const haproxyStatsPort = firstFiniteNumber(haproxyStats.port, lb.statsPort, lb.stats_port);
    const upstreamProxyPort = firstFiniteNumber(upstreamProxy.port);

    const bridgeTransport = firstString(bridges.transport, bridges.transportName, bridges.transport_name);
    const inlineBridgeLines = getStringArray(bridges.inlineLines ?? bridges.inline_lines).join('\n');
    const exitNodes = getStringArray(routing.exitNodes ?? routing.exit_nodes).join(',');
    const excludeNodes = getStringArray(routing.excludeNodes ?? routing.exclude_nodes).join(',');
    const anonymityLevel = firstString(circuits.preset, circuits.anonymityLevel, circuits.anonymity_level);

    if (instances === null) warnings.push('v2 bundle did not declare instance count, so the current default was used.');
    if (socksBase === null) warnings.push('v2 bundle did not declare socksBase, so the current default was used.');
    if (controlBase === null) warnings.push('v2 bundle did not declare controlBase, so the current default was used.');

    const importedState: MultitorConfiguratorState = {
      ...fallback,
      instances: instances ?? fallback.instances,
      socksBase: socksBase ?? fallback.socksBase,
      controlBase: controlBase ?? fallback.controlBase,
      lbPort: lbPort ?? fallback.lbPort,
      usePrivoxy: firstBooleanLike(privoxy.enabled, runtime.usePrivoxy, runtime.use_privoxy) ?? fallback.usePrivoxy,
      privoxyBase: privoxyBase ?? fallback.privoxyBase,
      useBridges: firstBooleanLike(bridges.enabled, runtime.useBridges, runtime.use_bridges) ?? Boolean(inlineBridgeLines || firstString(bridges.filePath, bridges.file_path, runtime.bridge_file, runtime.bridgeFile)),
      bridgeTransport: parseBridgeTransport(bridgeTransport, fallback.bridgeTransport),
      bridgeLines: inlineBridgeLines || fallback.bridgeLines,
      bridgeFilePath: firstString(bridges.filePath, bridges.file_path, runtime.bridge_file, runtime.bridgeFile) ?? fallback.bridgeFilePath,
      transportPluginPath: firstString(bridges.transportPluginPath, bridges.transport_plugin_path, runtime.transport_plugin_path) ?? fallback.transportPluginPath,
      anonymityLevel: parseAnonymityLevel(anonymityLevel, fallback.anonymityLevel),
      exitNodes: exitNodes || firstString(routing.exitNodesRaw, routing.exit_nodes_raw) || fallback.exitNodes,
      excludeNodes: excludeNodes || firstString(routing.excludeNodesRaw, routing.exclude_nodes_raw) || fallback.excludeNodes,
      strictNodes: firstBooleanLike(routing.strictNodes, routing.strict_nodes) ?? fallback.strictNodes,
      maxCircuitDirtiness: firstFiniteNumber(circuits.maxCircuitDirtiness, circuits.max_circuit_dirtiness) ?? fallback.maxCircuitDirtiness,
      newCircuitPeriod: firstFiniteNumber(circuits.newCircuitPeriod, circuits.new_circuit_period) ?? fallback.newCircuitPeriod,
      circuitBuildTimeout: firstFiniteNumber(circuits.circuitBuildTimeout, circuits.circuit_build_timeout, circuits.buildTimeout, circuits.build_timeout) ?? fallback.circuitBuildTimeout,
      useLaunchd: firstBooleanLike(launchd.enabled, runtime.useLaunchd, runtime.use_launchd) ?? fallback.useLaunchd,
      enableDnsPort: firstBooleanLike(dns.enabled) ?? (dnsPortBase !== null ? true : fallback.enableDnsPort),
      dnsPortBase: dnsPortBase ?? fallback.dnsPortBase,
      interfaceName: firstString(network.interfaceName, network.interface_name) ?? fallback.interfaceName,
      enableKillSwitch: firstBooleanLike(routing.enableKillSwitch, routing.enable_kill_switch, runtime.enableKillSwitch, runtime.enable_kill_switch) ?? fallback.enableKillSwitch,
      useUpstreamProxy: firstBooleanLike(upstreamProxy.enabled) ?? Boolean(firstString(upstreamProxy.addr, upstreamProxy.host, upstreamProxy.address)),
      upstreamProxyType: parseUpstreamProxyType(firstString(upstreamProxy.type, upstreamProxy.proxyType, upstreamProxy.proxy_type), fallback.upstreamProxyType),
      upstreamProxyAddr: firstString(upstreamProxy.addr, upstreamProxy.address, upstreamProxy.host) ?? fallback.upstreamProxyAddr,
      upstreamProxyPort: upstreamProxyPort ?? fallback.upstreamProxyPort,
      upstreamProxyUser: firstString(upstreamProxy.user, upstreamProxy.username) ?? fallback.upstreamProxyUser,
      upstreamProxyPass: firstString(upstreamProxy.pass, upstreamProxy.password) ?? fallback.upstreamProxyPass,
      haproxyStatsPort: haproxyStatsPort ?? fallback.haproxyStatsPort,
      haproxyStatsUser: firstString(haproxyStats.user, haproxyStats.username, lb.statsUser, lb.stats_user) ?? fallback.haproxyStatsUser,
      haproxyStatsPass: firstString(haproxyStats.pass, haproxyStats.password, lb.statsPass, lb.stats_pass) ?? fallback.haproxyStatsPass,
    };

    if (!inlineBridgeLines && importedState.useBridges) {
      warnings.push('v2 bundle did not include inline bridge lines, so the current bridge preview text was preserved.');
    }

    return { state: importedState, warnings };
  } catch (error) {
    return {
      state: fallback,
      warnings: [error instanceof Error ? `Could not parse v2 config.json: ${error.message}` : 'Could not parse v2 config.json.'],
    };
  }
}
