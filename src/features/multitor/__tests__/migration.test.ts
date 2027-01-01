import { DEFAULT_MULTITOR_CONFIG } from '../config/state';
import { generatedConfigFiles, generatedConfigJson } from '../config/generate';
import { importMultitorBundleToConfiguratorState } from '../import-export/import';
import {
  MULTITOR_BUNDLE_KIND,
  MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
  validateImportedMultitorBundle,
} from '../import-export/manifest';
import { migrateValidatedMultitorBundle } from '../import-export/migrate';

function manifestFile(manifest: unknown) {
  return {
    relativePath: MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
    content: JSON.stringify(manifest, null, 2),
  };
}

describe('migrateValidatedMultitorBundle', () => {
  it('imports current-schema bundles without using the migration layer', () => {
    const config = {
      ...DEFAULT_MULTITOR_CONFIG,
      instances: 3,
      socksBase: 29050,
      controlBase: 29150,
      useBridges: true,
      bridgeTransport: 'obfs4' as const,
      bridgeFilePath: 'bridges.txt',
      enableDnsPort: true,
    };

    const files = generatedConfigFiles(config);
    const manifest = {
      kind: MULTITOR_BUNDLE_KIND,
      schemaVersion: 1,
      bundleVersion: '1.0.0',
      tool: 'multitor',
      configSchema: 'multitor-configurator-state@1',
      exportedAt: '2026-04-06T00:00:00.000Z',
      exportedBy: { appName: 'macOS Privacy Suite', appVersion: '0.1.0' },
      files: files.map((file) => ({
        role: file.key,
        relativePath: file.name,
        mediaType: file.key === 'config' ? 'application/json' : 'text/plain',
        required: true,
        description: file.description,
      })),
      notes: [],
    };

    const result = importMultitorBundleToConfiguratorState([
      manifestFile(manifest),
      ...files.map((file) => ({ relativePath: file.name, content: file.content })),
    ]);

    expect(result.ok).toBe(true);
    expect(result.migration.attempted).toBe(false);
    expect(result.migration.migrated).toBe(false);
    expect(result.migration.steps).toContain('Bundle already matches the current configurator schema.');
    expect(result.state.instances).toBe(3);
    expect(result.state.socksBase).toBe(29050);
    expect(result.state.controlBase).toBe(29150);
    expect(result.state.enableDnsPort).toBe(true);
    expect(result.state.bridgeLines).toBe(files.find((file) => file.key === 'bridges')?.content);
    expect(result.importedByKey.config).toContain('"instance_overrides"');
  });

  it('migrates v2 bundles into the current configurator state and normalizes bridge content', () => {
    const v2Config = {
      instanceCount: 2,
      runtime: {
        instance_count: 2,
        ports: {
          socks_base: 39050,
          control_base: 39150,
        },
        privoxy: {
          enabled: true,
          base_port: 38110,
        },
        dns: {
          enabled: true,
          base_port: 35353,
        },
        bridges: {
          enabled: true,
          transport: 'obfs4',
        },
        launchd: {
          enabled: true,
        },
        network: {
          interface_name: 'en7',
        },
        load_balancer: {
          port: 38080,
          stats_user: 'stats-user',
          stats_pass: 'stats-pass',
          stats: { port: 4936 },
        },
        upstream_proxy: {
          enabled: true,
          type: 'HTTPSProxy',
          addr: '10.0.0.8',
          port: 8080,
          user: 'alice',
          pass: 'secret',
        },
      },
      routing: {
        exit_nodes: ['{ca}', '{us}'],
        exclude_nodes: ['{ru}'],
        strict_nodes: true,
        enable_kill_switch: true,
      },
      circuits: {
        preset: 'max',
        max_circuit_dirtiness: 20,
        new_circuit_period: 15,
        circuit_build_timeout: 25,
      },
    };

    const v2Manifest = {
      kind: MULTITOR_BUNDLE_KIND,
      schemaVersion: 2,
      bundleVersion: '2.0.0',
      tool: 'multitor',
      configSchema: 'multitor-configurator-state@2',
      exportedAt: '2026-04-06T00:00:00.000Z',
      exportedBy: { appName: 'macOS Privacy Suite', appVersion: '0.2.0' },
      files: [
        { role: 'config', relativePath: 'config.json', mediaType: 'application/json', required: true, description: 'config' },
        { role: 'torrc', relativePath: 'torrc.instance1', mediaType: 'text/plain', required: true, description: 'torrc' },
        { role: 'haproxy', relativePath: 'haproxy.cfg', mediaType: 'text/plain', required: true, description: 'haproxy' },
        { role: 'privoxy', relativePath: 'privoxy.conf', mediaType: 'text/plain', required: true, description: 'privoxy' },
        { role: 'bridges', relativePath: 'bridges.txt', mediaType: 'text/plain', required: true, description: 'bridges' },
        { role: 'pf', relativePath: 'multitor.pf.conf', mediaType: 'text/plain', required: true, description: 'pf' },
      ],
      notes: [],
    };

    const validation = validateImportedMultitorBundle([
      manifestFile(v2Manifest),
      { relativePath: 'config.json', content: JSON.stringify(v2Config, null, 2) },
      { relativePath: 'torrc.instance1', content: '# torrc' },
      { relativePath: 'haproxy.cfg', content: '# haproxy' },
      { relativePath: 'privoxy.conf', content: '# privoxy' },
      { relativePath: 'bridges.txt', content: 'obfs4 192.0.2.10:9001 cert=abc iat-mode=0' },
      { relativePath: 'multitor.pf.conf', content: '# pf' },
    ]);

    expect(validation.ok).toBe(true);
    expect(validation.requiresMigration).toBe(true);

    const result = migrateValidatedMultitorBundle(validation);

    expect(result.ok).toBe(true);
    expect(result.migration.attempted).toBe(true);
    expect(result.migration.migrated).toBe(true);
    expect(result.migration.steps).toContain('Mapped v2 runtime, bridge, proxy, routing, and circuit fields into the current configurator state.');
    expect(result.state.instances).toBe(2);
    expect(result.state.socksBase).toBe(39050);
    expect(result.state.controlBase).toBe(39150);
    expect(result.state.lbPort).toBe(38080);
    expect(result.state.enableDnsPort).toBe(true);
    expect(result.state.dnsPortBase).toBe(35353);
    expect(result.state.interfaceName).toBe('en7');
    expect(result.state.enableKillSwitch).toBe(true);
    expect(result.state.upstreamProxyType).toBe('HTTPSProxy');
    expect(result.state.upstreamProxyAddr).toBe('10.0.0.8');
    expect(result.state.upstreamProxyUser).toBe('alice');
    expect(result.state.bridgeLines).toBe('obfs4 192.0.2.10:9001 cert=abc iat-mode=0');
    expect(result.warnings).toContain('v2 bundle did not include inline bridge lines, so the current bridge preview text was preserved.');
    expect(result.migration.steps).toContain('Applied imported bridge text as the normalized bridges artifact.');
  });

  it('fails with a targeted migration error when a migratable bundle omits config.json', () => {
    const v2ManifestWithoutConfig = {
      kind: MULTITOR_BUNDLE_KIND,
      schemaVersion: 2,
      bundleVersion: '2.0.0',
      tool: 'multitor',
      configSchema: 'multitor-configurator-state@2',
      exportedAt: '2026-04-06T00:00:00.000Z',
      exportedBy: { appName: 'macOS Privacy Suite', appVersion: '0.2.0' },
      files: [
        { role: 'torrc', relativePath: 'torrc.instance1', mediaType: 'text/plain', required: true, description: 'torrc' },
        { role: 'haproxy', relativePath: 'haproxy.cfg', mediaType: 'text/plain', required: true, description: 'haproxy' },
        { role: 'privoxy', relativePath: 'privoxy.conf', mediaType: 'text/plain', required: true, description: 'privoxy' },
        { role: 'bridges', relativePath: 'bridges.txt', mediaType: 'text/plain', required: true, description: 'bridges' },
        { role: 'pf', relativePath: 'multitor.pf.conf', mediaType: 'text/plain', required: true, description: 'pf' },
      ],
      notes: [],
    };

    const validation = validateImportedMultitorBundle([
      manifestFile(v2ManifestWithoutConfig),
      { relativePath: 'torrc.instance1', content: '# torrc' },
      { relativePath: 'haproxy.cfg', content: '# haproxy' },
      { relativePath: 'privoxy.conf', content: '# privoxy' },
      { relativePath: 'bridges.txt', content: 'bridge line' },
      { relativePath: 'multitor.pf.conf', content: '# pf' },
    ]);

    expect(validation.ok).toBe(true);
    expect(validation.requiresMigration).toBe(true);

    const result = migrateValidatedMultitorBundle(validation);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Bundle requires migration but does not include config.json.');
    expect(result.migration.errors).toContain('Bundle requires migration but does not include config.json.');
  });
});
