import type { CommandEnvelope, ExportTextFileEntry } from '../../../../electron/backend/core/ipc-contract';
import { transportPluginLine } from './bridges';
import type { GeneratedConfigFile, MultitorConfiguratorState } from './state';

function runtimeOptions(config: MultitorConfiguratorState) {
  return {
    use_privoxy: config.usePrivoxy,
    bridge_file: config.bridgeFilePath.trim() || null,
    pluggable_transport: config.useBridges ? config.bridgeTransport : null,
    transport_plugin_path: config.transportPluginPath.trim() || null,
    use_launchd: config.useLaunchd,
    enable_kill_switch: config.enableKillSwitch,
    upstream_proxy: config.useUpstreamProxy
      ? {
          type: config.upstreamProxyType,
          addr: config.upstreamProxyAddr,
          port: config.upstreamProxyPort,
          user: config.upstreamProxyUser || null,
          pass: config.upstreamProxyPass || null,
        }
      : null,
  };
}

export function generatedTorrc(config: MultitorConfiguratorState, index = 0): string {
  const socksPort = config.socksBase + index;
  const controlPort = config.controlBase + index;
  const dnsPort = config.enableDnsPort ? `\nDNSPort 127.0.0.1:${config.dnsPortBase + index}` : '';
  const transport = transportPluginLine(config);
  const bridgeLines = config.useBridges
    ? config.bridgeLines
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => (line.startsWith('Bridge ') ? line : `Bridge ${line}`))
        .join('\n')
    : '';
  const proxyAuth = config.upstreamProxyUser && config.upstreamProxyPass ? `${config.upstreamProxyUser}:${config.upstreamProxyPass}@` : '';
  const upstream = config.useUpstreamProxy ? `\n${config.upstreamProxyType} ${proxyAuth}${config.upstreamProxyAddr}:${config.upstreamProxyPort}` : '';
  return `# Generated torrc preview for instance ${index + 1}
SocksPort 127.0.0.1:${socksPort}
ControlPort 127.0.0.1:${controlPort}
CookieAuthentication 1
DataDirectory ~/multitor/instance-${index + 1}
MaxCircuitDirtiness ${config.maxCircuitDirtiness}
NewCircuitPeriod ${config.newCircuitPeriod}
CircuitBuildTimeout ${config.circuitBuildTimeout}
${config.exitNodes.trim() ? `ExitNodes ${config.exitNodes.trim()}` : ''}
${config.excludeNodes.trim() ? `ExcludeNodes ${config.excludeNodes.trim()}` : ''}
StrictNodes ${config.strictNodes ? 1 : 0}${dnsPort}${upstream}
${config.useBridges ? `UseBridges 1\n${transport ? `ClientTransportPlugin ${transport}\n` : ''}${bridgeLines}` : '# Bridges disabled'}
`.replace(/\n{3,}/g, '\n\n');
}

export function generatedHaproxy(config: MultitorConfiguratorState): string {
  const servers = Array.from({ length: config.instances }, (_, index) => `    server tor${index + 1} 127.0.0.1:${config.socksBase + index} check`).join('\n');
  return `global
    daemon
    maxconn 4096

listen stats
    bind 127.0.0.1:${config.haproxyStatsPort}
    mode http
    stats enable
    stats uri /haproxy?stats
    stats auth ${config.haproxyStatsUser}:${config.haproxyStatsPass}

defaults
    mode tcp
    timeout connect 5s
    timeout client 1m
    timeout server 1m

listen tor_cluster
    bind 127.0.0.1:${config.lbPort}
    balance roundrobin
${servers}`;
}

export function generatedPrivoxy(config: MultitorConfiguratorState): string {
  return `listen-address 127.0.0.1:${config.privoxyBase}
forward-socks5t / 127.0.0.1:${config.lbPort} .`;
}

export function generatedPfKillRules(interfaceName: string): string {
  return `# multitor-macos kill switch anchor
block drop all
block drop out inet6 all
pass quick on lo0 all
pass out quick proto tcp user root flags S/SA keep state
pass out quick proto tcp user _tor flags S/SA keep state
pass out quick proto udp to any port 53 keep state
pass out quick on ${interfaceName} proto udp from any port 68 to any port 67
block drop out on ${interfaceName} all`;
}

export function generatedPfBaseRules(interfaceName: string): string {
  return `set skip on lo0
scrub in all
nat on ${interfaceName} from !(${interfaceName}) to any -> (${interfaceName})
pass in all flags S/SA keep state
pass out all flags S/SA keep state`;
}

export function generatedConfigJson(config: MultitorConfiguratorState): string {
  const runtime = runtimeOptions(config);
  const instanceOverrides = Array.from({ length: config.instances }, (_, index) => ({
    name: `tor${index + 1}`,
    socks_port: config.socksBase + index,
    control_port: config.controlBase + index,
    dns_port: config.enableDnsPort ? config.dnsPortBase + index : null,
    privoxy_port: config.usePrivoxy ? config.privoxyBase + index : null,
    bridge_file: runtime.bridge_file,
    pluggable_transport: runtime.pluggable_transport,
    tor_opts: {
      MaxCircuitDirtiness: String(config.maxCircuitDirtiness),
      NewCircuitPeriod: String(config.newCircuitPeriod),
      CircuitBuildTimeout: String(config.circuitBuildTimeout),
      ...(config.exitNodes.trim() ? { ExitNodes: config.exitNodes.trim() } : {}),
      ...(config.excludeNodes.trim() ? { ExcludeNodes: config.excludeNodes.trim() } : {}),
      StrictNodes: config.strictNodes ? '1' : '0',
    },
  }));
  const policy = {
    default_target: {
      instance: 'tor1',
      protocol: config.usePrivoxy ? 'http' : 'socks5',
      export_name: 'default',
    },
    rules: [
      {
        name: 'tor-browser',
        target: { instance: 'tor1', protocol: 'socks5', export_name: 'tor-browser' },
        apps: ['Tor Browser'],
        domains: [],
        urls: [],
        notes: 'Sample policy preview from merged configurator.',
      },
    ],
  };
  return JSON.stringify({ runtime, instance_overrides: instanceOverrides, policy }, null, 2);
}

export function generatedConfigFiles(config: MultitorConfiguratorState): GeneratedConfigFile[] {
  return [
    { key: 'config', name: 'config.json', language: 'json', description: 'Merged app preview of the Python backend JSON config.', content: generatedConfigJson(config) },
    { key: 'torrc', name: 'torrc.instance1', language: 'ini', description: 'Preview torrc for the first instance using the current configurator state.', content: generatedTorrc(config, 0) },
    { key: 'haproxy', name: 'haproxy.cfg', language: 'cfg', description: 'HAProxy load-balancer and stats listener preview.', content: generatedHaproxy(config) },
    { key: 'privoxy', name: 'privoxy.conf', language: 'cfg', description: 'Privoxy preview routed to the generated HAProxy listener.', content: generatedPrivoxy(config) },
    { key: 'bridges', name: 'bridges.txt', language: 'txt', description: 'Bridge lines that would be paired with the selected transport mode.', content: config.bridgeLines.trim() || '# No bridge lines provided' },
    { key: 'pf', name: 'multitor.pf.conf', language: 'pf', description: 'PF rules based on the selected interface and kill-switch mode.', content: config.enableKillSwitch ? generatedPfKillRules(config.interfaceName) : generatedPfBaseRules(config.interfaceName) },
  ];
}

function hasUsableBridgeContent(content: string | undefined): boolean {
  if (!content) return false;
  const trimmed = content.trim();
  return Boolean(trimmed) && trimmed !== '# No bridge lines provided';
}

function patchConfigJsonForValidation(configContent: string, bridgeContent: string | undefined): string {
  try {
    const parsed = JSON.parse(configContent) as Record<string, unknown>;
    const runtime = parsed.runtime && typeof parsed.runtime === 'object' ? parsed.runtime as Record<string, unknown> : null;
    const instanceOverrides = Array.isArray(parsed.instance_overrides)
      ? parsed.instance_overrides.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      : [];

    if (!runtime) {
      return configContent;
    }

    const hasBridgeBundle = hasUsableBridgeContent(bridgeContent);
    const runtimeTransport = typeof runtime.pluggable_transport === 'string' ? runtime.pluggable_transport.trim() : '';
    const runtimeBridgeFile = typeof runtime.bridge_file === 'string' ? runtime.bridge_file.trim() : '';

    if (hasBridgeBundle && runtimeTransport && !runtimeBridgeFile) {
      runtime.bridge_file = 'bridges.txt';
      for (const override of instanceOverrides) {
        const overrideBridgeFile = typeof override.bridge_file === 'string' ? override.bridge_file.trim() : '';
        if (!overrideBridgeFile) {
          override.bridge_file = 'bridges.txt';
        }
      }
      parsed.runtime = runtime;
      parsed.instance_overrides = instanceOverrides;
      return JSON.stringify(parsed, null, 2);
    }

    return configContent;
  } catch {
    return configContent;
  }
}

export function validationBundleFiles(files: GeneratedConfigFile[]): ExportTextFileEntry[] {
  const bridgeContent = files.find((file) => file.key === 'bridges')?.content;
  return files.map((file) => ({
    relativePath: file.name,
    content: file.key === 'config' ? patchConfigJsonForValidation(file.content, bridgeContent) : file.content,
  }));
}

export function formatMultitorValidationReport(
  envelope: CommandEnvelope | null | undefined,
  sourceLabel = 'generated configurator bundle',
): string {
  if (!envelope) {
    return 'No validation run yet.';
  }

  const parsed = envelope.data && typeof envelope.data === 'object' ? envelope.data as Record<string, unknown> : null;
  const issues = Array.isArray(parsed?.issues)
    ? parsed.issues.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  const binaries = parsed?.binaries && typeof parsed.binaries === 'object' ? parsed.binaries as Record<string, unknown> : null;
  const lines = [
    `Source: ${sourceLabel}`,
    `Result: ${envelope.ok ? 'passed' : 'failed'}`,
    `Message: ${envelope.ok ? envelope.message : envelope.error?.message ?? envelope.message}`,
  ];

  if (issues.length > 0) {
    lines.push('', 'Issues:', ...issues.map((issue) => `- ${issue}`));
  }

  if (binaries) {
    const binaryLines = Object.entries(binaries)
      .filter(([, value]) => typeof value === 'string' && value.trim().length > 0)
      .map(([name, value]) => `- ${name}: ${value}`);
    if (binaryLines.length > 0) {
      lines.push('', 'Resolved binaries:', ...binaryLines);
    }
  }

  const payloadStdout = typeof parsed?.stdout === 'string' ? parsed.stdout.trim() : '';
  const payloadStderr = typeof parsed?.stderr === 'string' ? parsed.stderr.trim() : '';
  if (!envelope.ok && issues.length === 0 && (payloadStderr || payloadStdout)) {
    lines.push('', 'Backend output:', payloadStderr || payloadStdout);
  }

  if (Array.isArray(envelope.meta?.command) && envelope.meta?.command.length) {
    lines.push('', `Command: ${envelope.meta.command.join(' ')}`);
  }

  return lines.join('\n');
}
