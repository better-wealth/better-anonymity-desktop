export {
  ANONYMITY_PRESETS,
  CURRENT_MULTITOR_CONFIG_SCHEMA,
  DEFAULT_MULTITOR_CONFIG,
  MIGRATABLE_MULTITOR_CONFIG_SCHEMAS,
  multitorInitPreviewRequest,
  multitorValidateArgs,
  type AnonymityLevel,
  type BridgeTransport,
  type GeneratedConfigFile,
  type GeneratedConfigFileKey,
  type ImportedConfiguratorStateResult,
  type MultitorConfiguratorState,
  type UpstreamProxyType,
} from './config/state';

export {
  BRIDGE_EXAMPLES,
  BRIDGE_FORMAT_HINTS,
  transportPluginLine,
  validateBridgeLines,
} from './config/bridges';

export {
  formatMultitorValidationReport,
  generatedConfigFiles,
  generatedConfigJson,
  generatedHaproxy,
  generatedPfBaseRules,
  generatedPfKillRules,
  generatedPrivoxy,
  generatedTorrc,
  validationBundleFiles,
} from './config/generate';

export {
  importConfiguratorStateFromConfigJson,
  importConfiguratorStateFromConfigJsonV2,
} from './config/validate';

export {
  createMultitorBundleManifest,
  GENERATED_CONFIG_FILE_NAMES,
  MIGRATABLE_MULTITOR_BUNDLE_SCHEMA_VERSIONS,
  MULTITOR_BUNDLE_IMPORT_FILE_NAMES,
  MULTITOR_BUNDLE_KIND,
  MULTITOR_BUNDLE_MANIFEST_FILE_NAME,
  MULTITOR_BUNDLE_SCHEMA_VERSION,
  MULTITOR_BUNDLE_VERSION,
  SUPPORTED_MULTITOR_BUNDLE_SCHEMA_VERSIONS,
  validateImportedMultitorBundle,
  type MultitorBundleManifest,
  type MultitorBundleManifestFileEntry,
  type MultitorBundleValidationResult,
  type MultitorConfigSchema,
} from './import-export/manifest';

export { generatedBundleManifestContent } from './import-export/export';

export { importMultitorBundleToConfiguratorState } from './import-export/import';

export {
  migrateValidatedMultitorBundle,
  type ImportedMultitorBundleResult,
  type MultitorBundleMigrationReport,
} from './import-export/migrate';
