import { DEFAULT_MULTITOR_CONFIG, type MultitorConfiguratorState } from '../config/state';
import { validateImportedMultitorBundle } from './manifest';
import { migrateValidatedMultitorBundle, type ImportedMultitorBundleResult } from './migrate';

export function importMultitorBundleToConfiguratorState(
  importedFiles: Array<{ relativePath: string; content: string }>,
  fallback: MultitorConfiguratorState = DEFAULT_MULTITOR_CONFIG,
): ImportedMultitorBundleResult {
  const validation = validateImportedMultitorBundle(importedFiles);
  return migrateValidatedMultitorBundle(validation, fallback);
}
