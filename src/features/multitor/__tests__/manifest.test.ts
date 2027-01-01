import { DEFAULT_MULTITOR_CONFIG } from '../config/state';
import { generatedConfigFiles } from '../config/generate';
import {
  MULTITOR_BUNDLE_CHECKSUM_ALGORITHM,
  MULTITOR_BUNDLE_KIND,
  MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
  MULTITOR_BUNDLE_SCHEMA_VERSION,
  byteLengthForText,
  checksumForText,
  createMultitorBundleManifest,
  validateImportedMultitorBundle,
} from '../import-export/manifest';

function bundleFilesWithManifest() {
  const files = generatedConfigFiles(DEFAULT_MULTITOR_CONFIG);
  const manifest = createMultitorBundleManifest(files, '0.1.0', '2026-04-06T00:00:00.000Z');
  return [
    {
      relativePath: MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
      content: JSON.stringify(manifest, null, 2),
    },
    ...files.map((file) => ({
      relativePath: `bundle/${file.name}`,
      content: file.content,
    })),
  ];
}

describe('validateImportedMultitorBundle', () => {
  it('accepts a current manifest bundle and maps declared files by role', () => {
    const files = generatedConfigFiles(DEFAULT_MULTITOR_CONFIG);
    const manifest = createMultitorBundleManifest(files, '0.1.0', '2026-04-06T00:00:00.000Z');

    expect(manifest.kind).toBe(MULTITOR_BUNDLE_KIND);
    expect(manifest.schemaVersion).toBe(MULTITOR_BUNDLE_SCHEMA_VERSION);
    expect(manifest.exportedBy.appVersion).toBe('0.1.0');
    expect(manifest.totalBytes).toBeGreaterThan(0);
    expect(manifest.files[0]?.checksumAlgorithm).toBe(MULTITOR_BUNDLE_CHECKSUM_ALGORITHM);
    expect(manifest.files[0]?.checksum).toBeTruthy();
    expect(manifest.files[0]?.byteLength).toBeGreaterThan(0);

    const result = validateImportedMultitorBundle(bundleFilesWithManifest());

    expect(result.ok).toBe(true);
    expect(result.mode).toBe('manifest');
    expect(result.requiresMigration).toBe(false);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.importedByKey.config).toContain('"runtime"');
    expect(result.importedByKey.bridges).toBe(files.find((file) => file.key === 'bridges')?.content);
    expect(result.importedByKey.pf).toContain('set skip on lo0');
    expect(result.summary).toContain('Mode: manifest');
    expect(result.summary).toContain('Declared total bytes:');
    expect(result.summary).toContain('No compatibility issues detected.');
  });

  it('falls back to legacy filename matching when the manifest is missing', () => {
    const files = generatedConfigFiles(DEFAULT_MULTITOR_CONFIG).map((file) => ({
      relativePath: `legacy/${file.name}`,
      content: file.content,
    }));

    const result = validateImportedMultitorBundle(files);

    expect(result.ok).toBe(true);
    expect(result.mode).toBe('legacy');
    expect(result.manifest).toBeNull();
    expect(result.importedByKey.config).toContain('"instance_overrides"');
    expect(result.warnings[0]).toContain('Legacy bundle detected');
    expect(result.summary).toContain('Mode: legacy');
  });

  it('rejects invalid manifests with duplicate roles and missing required files', () => {
    const invalidManifest = {
      kind: MULTITOR_BUNDLE_KIND,
      schemaVersion: MULTITOR_BUNDLE_SCHEMA_VERSION,
      bundleVersion: '1.0.0',
      tool: 'multitor',
      configSchema: 'multitor-configurator-state@1',
      exportedAt: '2026-04-06T00:00:00.000Z',
      exportedBy: { appName: 'macOS Privacy Suite', appVersion: '0.1.0' },
      files: [
        {
          role: 'config',
          relativePath: 'config.json',
          mediaType: 'application/json',
          required: true,
          description: 'config',
        },
        {
          role: 'config',
          relativePath: 'config-copy.json',
          mediaType: 'application/json',
          required: true,
          description: 'duplicate config',
        },
      ],
      notes: [],
    };

    const result = validateImportedMultitorBundle([
      {
        relativePath: MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
        content: JSON.stringify(invalidManifest),
      },
      {
        relativePath: 'config.json',
        content: '{}',
      },
    ]);

    expect(result.ok).toBe(false);
    expect(result.mode).toBe('invalid');
    expect(result.errors).toContain('Manifest declared duplicate role config.');
    expect(result.warnings).toContain('Manifest does not explicitly declare torrc.instance1.');
    expect(result.summary).toContain('Errors:');
  });

  it('round-trips writer metadata through the validator compatibility path', () => {
    const files = generatedConfigFiles(DEFAULT_MULTITOR_CONFIG);
    const manifest = createMultitorBundleManifest(files, '0.1.0', '2026-04-06T00:00:00.000Z');
    const configFile = files.find((file) => file.key === 'config');

    expect(configFile).toBeTruthy();
    expect(byteLengthForText(configFile!.content)).toBe(configFile!.content.length);
    expect(checksumForText(configFile!.content)).toBe(manifest.files.find((file) => file.role === 'config')?.checksum);

    const result = validateImportedMultitorBundle(bundleFilesWithManifest());

    expect(result.ok).toBe(true);
    expect(result.manifest?.totalBytes).toBe(manifest.totalBytes);
    expect(result.manifest?.files.find((file) => file.role === 'config')?.checksum).toBe(manifest.files.find((file) => file.role === 'config')?.checksum);
  });

  it('rejects bundles whose file contents do not match manifest checksums', () => {
    const bundle = bundleFilesWithManifest();
    const tampered = bundle.map((file) => (
      file.relativePath.endsWith('config.json') && file.relativePath !== MULTITOR_BUNDLE_MANIFEST_FILE_NAME
        ? { ...file, content: `${file.content}

{}` }
        : file
    ));

    const result = validateImportedMultitorBundle(tampered);

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes('Manifest checksum mismatch for config.json'))).toBe(true);
  });
});
