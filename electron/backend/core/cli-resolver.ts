import path from 'node:path';
import { app } from 'electron';
import { pathExists, resolveBinary } from './utils.js';

export function betterAnonymityCliCandidates(): string[] {
  const appPath = app.getAppPath();
  const cwd = process.cwd();
  const roots = [...new Set([appPath, path.resolve(appPath, '..'), cwd, path.resolve(cwd, '..')])];
  const envOverride = process.env.BETTER_ANONYMITY_BIN?.trim();
  const candidates: string[] = [];
  if (envOverride) {
    candidates.push(envOverride);
  }
  candidates.push('/opt/homebrew/bin/better-anonymity', '/usr/local/bin/better-anonymity');
  for (const root of roots) {
    candidates.push(
      path.join(root, 'betteranonymity', 'bin', 'better-anonymity'),
      path.join(root, 'better-anonymity', 'bin', 'better-anonymity'),
    );
  }
  return [...new Set(candidates)];
}

export async function resolveBetterAnonymityCli(): Promise<string | null> {
  const envOverride = process.env.BETTER_ANONYMITY_BIN?.trim();
  if (envOverride && (await pathExists(envOverride))) {
    return envOverride;
  }

  const fromPath = await resolveBinary('better-anonymity');
  if (fromPath) {
    return fromPath;
  }

  for (const candidate of betterAnonymityCliCandidates()) {
    if (await pathExists(candidate)) {
      return candidate;
    }
  }
  return null;
}
