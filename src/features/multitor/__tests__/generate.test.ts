import type { CommandEnvelope } from '../../../../electron/backend/core/ipc-contract';
import { DEFAULT_MULTITOR_CONFIG } from '../config/state';
import {
  formatMultitorValidationReport,
  generatedConfigFiles,
  generatedTorrc,
  validationBundleFiles,
} from '../config/generate';

describe('multitor config generation helpers', () => {
  it('renders torrc previews with dns, bridges, and upstream proxy directives', () => {
    const torrc = generatedTorrc({
      ...DEFAULT_MULTITOR_CONFIG,
      enableDnsPort: true,
      useBridges: true,
      bridgeTransport: 'obfs4',
      bridgeLines: 'obfs4 203.0.113.5:9001 cert=abc iat-mode=0',
      transportPluginPath: '/opt/homebrew/bin/obfs4proxy',
      useUpstreamProxy: true,
      upstreamProxyType: 'HTTPSProxy',
      upstreamProxyAddr: '127.0.0.2',
      upstreamProxyPort: 8443,
      upstreamProxyUser: 'bob',
      upstreamProxyPass: 'hunter2',
      exitNodes: '{ca}',
      excludeNodes: '{ru}',
      strictNodes: true,
    });

    expect(torrc).toContain('DNSPort 127.0.0.1:15353');
    expect(torrc).toContain('HTTPSProxy bob:hunter2@127.0.0.2:8443');
    expect(torrc).toContain('UseBridges 1');
    expect(torrc).toContain('ClientTransportPlugin obfs4 exec /opt/homebrew/bin/obfs4proxy');
    expect(torrc).toContain('Bridge obfs4 203.0.113.5:9001 cert=abc iat-mode=0');
    expect(torrc).toContain('ExitNodes {ca}');
    expect(torrc).toContain('ExcludeNodes {ru}');
    expect(torrc).toContain('StrictNodes 1');
  });

  it('patches config.json for validation when bridges are bundled but bridge_file is unset', () => {
    const files = generatedConfigFiles({
      ...DEFAULT_MULTITOR_CONFIG,
      useBridges: true,
      bridgeTransport: 'obfs4',
      bridgeFilePath: '',
      bridgeLines: 'obfs4 203.0.113.7:9001 cert=abc iat-mode=0',
    });

    const validationFiles = validationBundleFiles(files);
    const patchedConfig = JSON.parse(validationFiles.find((file) => file.relativePath === 'config.json')?.content ?? '{}') as {
      runtime?: { bridge_file?: string };
      instance_overrides?: Array<{ bridge_file?: string }>;
    };

    expect(patchedConfig.runtime?.bridge_file).toBe('bridges.txt');
    expect(patchedConfig.instance_overrides?.every((entry) => entry.bridge_file === 'bridges.txt')).toBe(true);
    expect(validationFiles.find((file) => file.relativePath === 'bridges.txt')?.content).toContain('obfs4 203.0.113.7:9001');
  });

  it('formats validation reports with issues and binary hints', () => {
    const envelope: CommandEnvelope = {
      ok: false,
      tool: 'multitor',
      action: 'validate',
      timestamp: '2026-04-06T00:00:00.000Z',
      message: 'validation failed',
      warnings: [],
      error: {
        type: 'invalid_config',
        message: 'validation failed',
      },
      data: {
        issues: ['Missing bridges file', 'Port overlap detected'],
        binaries: {
          tor: '/opt/homebrew/bin/tor',
          haproxy: false,
        },
      },
    };

    const report = formatMultitorValidationReport(envelope, 'imported bundle');

    expect(report).toContain('Source: imported bundle');
    expect(report).toContain('Result: failed');
    expect(report).toContain('Message: validation failed');
    expect(report).toContain('- Missing bridges file');
    expect(report).toContain('- Port overlap detected');
    expect(report).toContain('Resolved binaries:');
    expect(report).toContain('- tor: /opt/homebrew/bin/tor');
  });
});
