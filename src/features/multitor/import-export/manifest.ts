import {
  CURRENT_MULTITOR_CONFIG_SCHEMA,
  MIGRATABLE_MULTITOR_CONFIG_SCHEMAS,
  isGeneratedConfigFileKey,
  type GeneratedConfigFile,
  type GeneratedConfigFileKey,
} from '../config/state';

export const MULTITOR_BUNDLE_CHECKSUM_ALGORITHM = 'fnv1a-64';

export interface MultitorBundleManifestFileEntry {
  role: GeneratedConfigFileKey;
  relativePath: string;
  mediaType: string;
  required: boolean;
  description: string;
  byteLength?: number;
  checksumAlgorithm?: typeof MULTITOR_BUNDLE_CHECKSUM_ALGORITHM;
  checksum?: string;
}

export type MultitorConfigSchema = typeof CURRENT_MULTITOR_CONFIG_SCHEMA | (typeof MIGRATABLE_MULTITOR_CONFIG_SCHEMAS)[number];

export interface MultitorBundleManifest {
  kind: typeof MULTITOR_BUNDLE_KIND;
  schemaVersion: number;
  bundleVersion: string;
  tool: 'multitor';
  configSchema: string;
  exportedAt: string;
  exportedBy: {
    appName: string;
    appVersion: string | null;
  };
  totalBytes?: number;
  files: MultitorBundleManifestFileEntry[];
  notes: string[];
}

export interface MultitorBundleValidationResult {
  ok: boolean;
  mode: 'manifest' | 'legacy' | 'invalid';
  manifest: MultitorBundleManifest | null;
  warnings: string[];
  errors: string[];
  importedByName: Record<string, string>;
  importedByKey: Partial<Record<GeneratedConfigFileKey, string>>;
  requiresMigration: boolean;
  migrationTargetConfigSchema: typeof CURRENT_MULTITOR_CONFIG_SCHEMA | null;
  summary: string;
}

export const MULTITOR_BUNDLE_KIND = 'multitor-config-bundle';
export const MULTITOR_BUNDLE_SCHEMA_VERSION = 1;
export const MULTITOR_BUNDLE_VERSION = '1.0.0';
export const MULTITOR_BUNDLE_MANIFEST_FILE_NAME = 'multitor.bundle.manifest.json';
export const MIGRATABLE_MULTITOR_BUNDLE_SCHEMA_VERSIONS = [2] as const;
export const SUPPORTED_MULTITOR_BUNDLE_SCHEMA_VERSIONS = [
  MULTITOR_BUNDLE_SCHEMA_VERSION,
  ...MIGRATABLE_MULTITOR_BUNDLE_SCHEMA_VERSIONS,
] as const;

export const GENERATED_CONFIG_FILE_NAMES = ['config.json', 'torrc.instance1', 'haproxy.cfg', 'privoxy.conf', 'bridges.txt', 'multitor.pf.conf'] as const;
export const MULTITOR_BUNDLE_IMPORT_FILE_NAMES = [MULTITOR_BUNDLE_MANIFEST_FILE_NAME, ...GENERATED_CONFIG_FILE_NAMES] as const;

function mediaTypeForFile(file: Pick<GeneratedConfigFile, 'key'>): string {
  if (file.key === 'config') return 'application/json';
  if (file.key === 'bridges') return 'text/plain';
  return 'text/plain';
}

function fileNameFromRelativePath(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/');
  const pieces = normalized.split('/').filter(Boolean);
  return pieces[pieces.length - 1] ?? relativePath;
}

const utf8Encoder = new TextEncoder();

export function byteLengthForText(content: string): number {
  return utf8Encoder.encode(content).byteLength;
}

export function checksumForText(content: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const bytes = utf8Encoder.encode(content);
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = (hash * prime) & 0xffffffffffffffffn;
  }
  return hash.toString(16).padStart(16, '0');
}

function describeManifest(
  manifest: MultitorBundleManifest | null,
  mode: MultitorBundleValidationResult['mode'],
  warnings: string[],
  errors: string[],
): string {
  const lines = [
    `Mode: ${mode}`,
    `Manifest file: ${MULTITOR_BUNDLE_MANIFEST_FILE_NAME}`,
  ];

  if (manifest) {
    lines.push(
      `Kind: ${manifest.kind}`,
      `Schema version: ${manifest.schemaVersion}`,
      `Bundle version: ${manifest.bundleVersion}`,
      `Tool: ${manifest.tool}`,
      `Config schema: ${manifest.configSchema}`,
      `Exported at: ${manifest.exportedAt}`,
      `Exported by: ${manifest.exportedBy.appName} ${manifest.exportedBy.appVersion ?? '(unknown version)'}`,
      `Declared files: ${manifest.files.length}`,
      `Declared total bytes: ${manifest.totalBytes ?? 'unknown'}`,
    );
  }

  if (warnings.length > 0) {
    lines.push('', 'Warnings:', ...warnings.map((warning) => `- ${warning}`));
  }
  if (errors.length > 0) {
    lines.push('', 'Errors:', ...errors.map((error) => `- ${error}`));
  }
  if (warnings.length === 0 && errors.length === 0) {
    lines.push('', 'No compatibility issues detected.');
  }

  return lines.join('\n');
}

export function createMultitorBundleManifest(
  files: GeneratedConfigFile[],
  appVersion: string | null,
  exportedAt = new Date().toISOString(),
): MultitorBundleManifest {
  const manifestFiles: MultitorBundleManifestFileEntry[] = files.map((file) => ({
    role: file.key,
    relativePath: file.name,
    mediaType: mediaTypeForFile(file),
    required: true,
    description: file.description,
    byteLength: byteLengthForText(file.content),
    checksumAlgorithm: MULTITOR_BUNDLE_CHECKSUM_ALGORITHM,
    checksum: checksumForText(file.content),
  }));

  return {
    kind: MULTITOR_BUNDLE_KIND,
    schemaVersion: MULTITOR_BUNDLE_SCHEMA_VERSION,
    bundleVersion: MULTITOR_BUNDLE_VERSION,
    tool: 'multitor',
    configSchema: CURRENT_MULTITOR_CONFIG_SCHEMA,
    exportedAt,
    exportedBy: {
      appName: 'macOS Privacy Suite',
      appVersion,
    },
    totalBytes: manifestFiles.reduce((total, file) => total + (file.byteLength ?? 0), 0),
    files: manifestFiles,
    notes: [
      'Importers should validate this manifest before applying config files.',
      'Legacy bundles without a manifest can still be imported with warnings.',
      'Schema-aware migration hooks may upgrade future bundle schemas into the current configurator state.',
      'Per-file checksums and byte counts help detect truncated or tampered bundle contents.',
    ],
  };
}

export function validateImportedMultitorBundle(
  importedFiles: Array<{ relativePath: string; content: string }>,
): MultitorBundleValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];
  const importedByName = Object.fromEntries(importedFiles.map((file) => [fileNameFromRelativePath(file.relativePath), file.content]));

  const manifestContent = importedByName[MULTITOR_BUNDLE_MANIFEST_FILE_NAME];
  const fallbackImportedByKey = Object.fromEntries(
    [
      ['config', importedByName['config.json']],
      ['torrc', importedByName['torrc.instance1']],
      ['haproxy', importedByName['haproxy.cfg']],
      ['privoxy', importedByName['privoxy.conf']],
      ['bridges', importedByName['bridges.txt']],
      ['pf', importedByName['multitor.pf.conf']],
    ].filter((entry): entry is [GeneratedConfigFileKey, string] => typeof entry[1] === 'string'),
  );

  if (typeof manifestContent !== 'string') {
    warnings.push(`Legacy bundle detected: ${MULTITOR_BUNDLE_MANIFEST_FILE_NAME} is missing, so compatibility checks fell back to filenames.`);
    return {
      ok: true,
      mode: 'legacy',
      manifest: null,
      warnings,
      errors,
      importedByName,
      importedByKey: fallbackImportedByKey,
      requiresMigration: false,
      migrationTargetConfigSchema: CURRENT_MULTITOR_CONFIG_SCHEMA,
      summary: describeManifest(null, 'legacy', warnings, errors),
    };
  }

  let manifest: MultitorBundleManifest | null = null;

  try {
    const parsed = JSON.parse(manifestContent) as Record<string, unknown>;
    const manifestFiles = Array.isArray(parsed.files) ? parsed.files : null;
    const parsedSchemaVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : Number.NaN;
    const parsedConfigSchema = typeof parsed.configSchema === 'string' ? parsed.configSchema : CURRENT_MULTITOR_CONFIG_SCHEMA;

    if (parsed.kind !== MULTITOR_BUNDLE_KIND) {
      errors.push(`Unsupported bundle kind: ${String(parsed.kind)}.`);
    }
    if (!Number.isFinite(parsedSchemaVersion) || !SUPPORTED_MULTITOR_BUNDLE_SCHEMA_VERSIONS.includes(parsedSchemaVersion as (typeof SUPPORTED_MULTITOR_BUNDLE_SCHEMA_VERSIONS)[number])) {
      errors.push(`Unsupported manifest schema version: ${String(parsed.schemaVersion)}.`);
    }
    if (parsed.tool !== 'multitor') {
      errors.push(`Manifest tool must be multitor, got ${String(parsed.tool)}.`);
    }
    if (!manifestFiles) {
      errors.push('Manifest did not include a files array.');
    }

    if (errors.length === 0 && manifestFiles) {
      const declaredFiles: MultitorBundleManifestFileEntry[] = [];
      const seenRoles = new Set<string>();
      const seenPaths = new Set<string>();

      for (const entry of manifestFiles) {
        if (!entry || typeof entry !== 'object') {
          errors.push('Manifest contained a non-object file entry.');
          continue;
        }
        const fileEntry = entry as Record<string, unknown>;
        const role = fileEntry.role;
        const relativePath = fileEntry.relativePath;
        const mediaType = typeof fileEntry.mediaType === 'string' ? fileEntry.mediaType : 'text/plain';
        const required = typeof fileEntry.required === 'boolean' ? fileEntry.required : true;
        const description = typeof fileEntry.description === 'string' ? fileEntry.description : '';
        const byteLength = typeof fileEntry.byteLength === 'number' && Number.isFinite(fileEntry.byteLength) ? fileEntry.byteLength : undefined;
        const checksumAlgorithm = fileEntry.checksumAlgorithm === MULTITOR_BUNDLE_CHECKSUM_ALGORITHM ? MULTITOR_BUNDLE_CHECKSUM_ALGORITHM : undefined;
        const checksum = typeof fileEntry.checksum === 'string' ? fileEntry.checksum : undefined;

        if (!isGeneratedConfigFileKey(role)) {
          errors.push(`Manifest declared an unknown file role: ${String(role)}.`);
          continue;
        }
        if (typeof relativePath !== 'string' || !relativePath.trim()) {
          errors.push(`Manifest file role ${role} is missing a relativePath.`);
          continue;
        }
        if (seenRoles.has(role)) {
          errors.push(`Manifest declared duplicate role ${role}.`);
          continue;
        }
        if (seenPaths.has(relativePath)) {
          errors.push(`Manifest declared duplicate path ${relativePath}.`);
          continue;
        }

        seenRoles.add(role);
        seenPaths.add(relativePath);
        declaredFiles.push({ role, relativePath, mediaType, required, description, byteLength, checksumAlgorithm, checksum });
      }

      manifest = {
        kind: MULTITOR_BUNDLE_KIND,
        schemaVersion: parsedSchemaVersion,
        bundleVersion: typeof parsed.bundleVersion === 'string' ? parsed.bundleVersion : 'unknown',
        tool: 'multitor',
        configSchema: parsedConfigSchema,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : 'unknown',
        exportedBy: parsed.exportedBy && typeof parsed.exportedBy === 'object'
          ? {
              appName: typeof (parsed.exportedBy as Record<string, unknown>).appName === 'string' ? (parsed.exportedBy as Record<string, unknown>).appName as string : 'Unknown app',
              appVersion: typeof (parsed.exportedBy as Record<string, unknown>).appVersion === 'string' ? (parsed.exportedBy as Record<string, unknown>).appVersion as string : null,
            }
          : { appName: 'Unknown app', appVersion: null },
        totalBytes: typeof parsed.totalBytes === 'number' && Number.isFinite(parsed.totalBytes) ? parsed.totalBytes : undefined,
        files: declaredFiles,
        notes: Array.isArray(parsed.notes) ? parsed.notes.filter((note): note is string => typeof note === 'string') : [],
      };

      if (declaredFiles.length === 0) {
        errors.push('Manifest did not declare any files.');
      }

      let declaredTotalBytes = 0;

      for (const file of declaredFiles) {
        const importedContent = importedByName[fileNameFromRelativePath(file.relativePath)];
        if (file.required && typeof importedContent !== 'string') {
          errors.push(`Required file missing from bundle: ${file.relativePath}.`);
          continue;
        }
        if (typeof importedContent !== 'string') {
          continue;
        }

        const actualByteLength = byteLengthForText(importedContent);
        declaredTotalBytes += actualByteLength;

        if (typeof file.byteLength === 'number' && file.byteLength !== actualByteLength) {
          errors.push(`Manifest byte length mismatch for ${file.relativePath}: expected ${file.byteLength}, got ${actualByteLength}.`);
        } else if (typeof file.byteLength !== 'number') {
          warnings.push(`Manifest does not declare byteLength for ${file.relativePath}.`);
        }

        if (file.checksumAlgorithm === MULTITOR_BUNDLE_CHECKSUM_ALGORITHM && typeof file.checksum === 'string') {
          const actualChecksum = checksumForText(importedContent);
          if (actualChecksum !== file.checksum) {
            errors.push(`Manifest checksum mismatch for ${file.relativePath}: expected ${file.checksum}, got ${actualChecksum}.`);
          }
        } else if (!file.checksum && !file.checksumAlgorithm) {
          warnings.push(`Manifest does not declare checksum metadata for ${file.relativePath}.`);
        } else {
          warnings.push(`Manifest declared unsupported checksum metadata for ${file.relativePath}.`);
        }
      }

      if (typeof manifest.totalBytes === 'number' && manifest.totalBytes !== declaredTotalBytes) {
        errors.push(`Manifest totalBytes mismatch: expected ${manifest.totalBytes}, got ${declaredTotalBytes}.`);
      } else if (typeof manifest.totalBytes !== 'number') {
        warnings.push('Manifest does not declare totalBytes for the bundle payload.');
      }

      for (const requiredName of GENERATED_CONFIG_FILE_NAMES) {
        if (!declaredFiles.some((file) => fileNameFromRelativePath(file.relativePath) === requiredName)) {
          warnings.push(`Manifest does not explicitly declare ${requiredName}.`);
        }
      }

      if (parsedSchemaVersion !== MULTITOR_BUNDLE_SCHEMA_VERSION || parsedConfigSchema !== CURRENT_MULTITOR_CONFIG_SCHEMA) {
        warnings.push(`Bundle manifest will be imported through the migration layer (${parsedSchemaVersion}/${parsedConfigSchema} -> ${MULTITOR_BUNDLE_SCHEMA_VERSION}/${CURRENT_MULTITOR_CONFIG_SCHEMA}).`);
      }
    }
  } catch (error) {
    errors.push(error instanceof Error ? `Could not parse ${MULTITOR_BUNDLE_MANIFEST_FILE_NAME}: ${error.message}` : `Could not parse ${MULTITOR_BUNDLE_MANIFEST_FILE_NAME}.`);
  }

  if (errors.length > 0) {
    return {
      ok: false,
      mode: 'invalid',
      manifest,
      warnings,
      errors,
      importedByName,
      importedByKey: fallbackImportedByKey,
      requiresMigration: false,
      migrationTargetConfigSchema: CURRENT_MULTITOR_CONFIG_SCHEMA,
      summary: describeManifest(manifest, 'invalid', warnings, errors),
    };
  }

  const importedByKey: Partial<Record<GeneratedConfigFileKey, string>> = {};
  for (const file of manifest?.files ?? []) {
    const content = importedByName[fileNameFromRelativePath(file.relativePath)];
    if (typeof content === 'string') {
      importedByKey[file.role] = content;
    }
  }

  const requiresMigration = Boolean(
    manifest
    && (manifest.schemaVersion !== MULTITOR_BUNDLE_SCHEMA_VERSION || manifest.configSchema !== CURRENT_MULTITOR_CONFIG_SCHEMA),
  );

  return {
    ok: true,
    mode: 'manifest',
    manifest,
    warnings,
    errors,
    importedByName,
    importedByKey,
    requiresMigration,
    migrationTargetConfigSchema: CURRENT_MULTITOR_CONFIG_SCHEMA,
    summary: describeManifest(manifest, 'manifest', warnings, errors),
  };
}
