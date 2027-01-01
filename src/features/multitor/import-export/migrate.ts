import { CURRENT_MULTITOR_CONFIG_SCHEMA, DEFAULT_MULTITOR_CONFIG, type GeneratedConfigFileKey, type MultitorConfiguratorState } from '../config/state';
import { importConfiguratorStateFromConfigJson, importConfiguratorStateFromConfigJsonV2 } from '../config/validate';
import { MULTITOR_BUNDLE_SCHEMA_VERSION, type MultitorBundleValidationResult } from './manifest';

export interface MultitorBundleMigrationReport {
  attempted: boolean;
  migrated: boolean;
  fromSchemaVersion: number | null;
  toSchemaVersion: typeof MULTITOR_BUNDLE_SCHEMA_VERSION;
  fromConfigSchema: string | null;
  toConfigSchema: typeof CURRENT_MULTITOR_CONFIG_SCHEMA;
  steps: string[];
  warnings: string[];
  errors: string[];
  summary: string;
}

export interface ImportedMultitorBundleResult {
  ok: boolean;
  validation: MultitorBundleValidationResult;
  migration: MultitorBundleMigrationReport;
  state: MultitorConfiguratorState;
  importedByKey: Partial<Record<GeneratedConfigFileKey, string>>;
  warnings: string[];
  errors: string[];
  summary: string;
}

function formatMigrationSummary(report: MultitorBundleMigrationReport): string {
  const lines = [
    'Migration:',
    `- Attempted: ${report.attempted ? 'yes' : 'no'}`,
    `- Migrated: ${report.migrated ? 'yes' : 'no'}`,
    `- From: ${report.fromSchemaVersion ?? 'legacy'} / ${report.fromConfigSchema ?? 'legacy'}`,
    `- To: ${report.toSchemaVersion} / ${report.toConfigSchema}`,
  ];
  if (report.steps.length > 0) lines.push('- Steps:', ...report.steps.map((step) => `  - ${step}`));
  if (report.warnings.length > 0) lines.push('- Warnings:', ...report.warnings.map((warning) => `  - ${warning}`));
  if (report.errors.length > 0) lines.push('- Errors:', ...report.errors.map((error) => `  - ${error}`));
  return lines.join('\n');
}

function emptyMigrationReport(validation: MultitorBundleValidationResult): MultitorBundleMigrationReport {
  const report: MultitorBundleMigrationReport = {
    attempted: false,
    migrated: false,
    fromSchemaVersion: validation.manifest?.schemaVersion ?? null,
    toSchemaVersion: MULTITOR_BUNDLE_SCHEMA_VERSION,
    fromConfigSchema: validation.manifest?.configSchema ?? null,
    toConfigSchema: CURRENT_MULTITOR_CONFIG_SCHEMA,
    steps: [],
    warnings: [],
    errors: [],
    summary: '',
  };
  report.summary = formatMigrationSummary(report);
  return report;
}

export function migrateValidatedMultitorBundle(
  validation: MultitorBundleValidationResult,
  fallback: MultitorConfiguratorState = DEFAULT_MULTITOR_CONFIG,
): ImportedMultitorBundleResult {
  const migration = emptyMigrationReport(validation);
  const warnings = [...validation.warnings];
  const errors = [...validation.errors];
  let state = fallback;
  const importedByKey = { ...validation.importedByKey };

  if (!validation.ok) {
    migration.errors.push(...validation.errors);
    migration.summary = formatMigrationSummary(migration);
    return {
      ok: false,
      validation,
      migration,
      state,
      importedByKey,
      warnings,
      errors,
      summary: `${validation.summary}\n\n${migration.summary}`,
    };
  }

  const configContent = validation.importedByName['config.json'];
  const bridgeText = validation.importedByName['bridges.txt'];

  if (typeof configContent === 'string') {
    let imported;

    if (validation.requiresMigration) {
      migration.attempted = true;
      migration.steps.push('Validated manifest against supported import schemas.');

      if (validation.manifest?.configSchema === 'multitor-configurator-state@2' || validation.manifest?.schemaVersion === 2) {
        imported = importConfiguratorStateFromConfigJsonV2(configContent, fallback);
        migration.steps.push('Mapped v2 runtime, bridge, proxy, routing, and circuit fields into the current configurator state.');
        migration.steps.push('Normalized imported files back onto the v1 generated-artifact keys.');
        migration.migrated = true;
      } else {
        const message = `No migration hook is registered for ${validation.manifest?.schemaVersion ?? 'unknown'} / ${validation.manifest?.configSchema ?? 'unknown'}.`;
        migration.errors.push(message);
        migration.summary = formatMigrationSummary(migration);
        return {
          ok: false,
          validation,
          migration,
          state,
          importedByKey,
          warnings,
          errors: [...errors, message],
          summary: `${validation.summary}\n\n${migration.summary}`,
        };
      }
    } else {
      imported = importConfiguratorStateFromConfigJson(configContent, fallback);
      migration.steps.push('Bundle already matches the current configurator schema.');
    }

    state = imported.state;
    warnings.push(...imported.warnings);
    migration.warnings.push(...imported.warnings);
    importedByKey.config = configContent;
  } else if (validation.requiresMigration) {
    const message = 'Bundle requires migration but does not include config.json.';
    migration.attempted = true;
    migration.errors.push(message);
    migration.summary = formatMigrationSummary(migration);
    return {
      ok: false,
      validation,
      migration,
      state,
      importedByKey,
      warnings,
      errors: [...errors, message],
      summary: `${validation.summary}\n\n${migration.summary}`,
    };
  }

  if (typeof bridgeText === 'string') {
    state = {
      ...state,
      bridgeLines: bridgeText,
      useBridges: Boolean(bridgeText.trim()) || state.useBridges,
    };
    importedByKey.bridges = bridgeText;
    if (validation.requiresMigration) {
      migration.steps.push('Applied imported bridge text as the normalized bridges artifact.');
    }
  }

  migration.summary = formatMigrationSummary(migration);
  return {
    ok: errors.length === 0 && migration.errors.length === 0,
    validation,
    migration,
    state,
    importedByKey,
    warnings: [...warnings, ...migration.warnings],
    errors: [...errors, ...migration.errors],
    summary: `${validation.summary}\n\n${migration.summary}`,
  };
}
