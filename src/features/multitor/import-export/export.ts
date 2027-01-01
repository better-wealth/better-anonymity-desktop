import type { GeneratedConfigFile } from '../config/state';
import { createMultitorBundleManifest } from './manifest';

export function generatedBundleManifestContent(
  files: GeneratedConfigFile[],
  appVersion: string | null,
  exportedAt = new Date().toISOString(),
): string {
  return JSON.stringify(createMultitorBundleManifest(files, appVersion, exportedAt), null, 2);
}
