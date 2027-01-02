import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { constants as fsConstants } from 'node:fs';
import { access, chmod, copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';

export interface ProcessResult {
  code: number;
  stdout: string;
  stderr: string;
}

const BINARY_CACHE_TTL_MS = 10_000;
const binaryCache = new Map<string, { value: string | null; expiresAt: number }>();

const TRUSTED_PYTHON_CANDIDATES = [
  '/opt/homebrew/bin/python3',
  '/usr/local/bin/python3',
  '/usr/bin/python3',
] as const;

export function clearBinaryCache(): void {
  binaryCache.clear();
}

export async function pathExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, fsConstants.R_OK);
    return true;
  } catch {
    return false;
  }
}

export async function executableExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export async function resolveBinary(name: string, extraCandidates: string[] = []): Promise<string | null> {
  const cacheKey = `${name}\0${extraCandidates.join('\0')}\0${process.env.PATH ?? ''}`;
  const now = Date.now();
  const cached = binaryCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  let resolved: string | null = null;
  const directCandidates = extraCandidates.filter(Boolean);
  for (const candidate of directCandidates) {
    if (candidate.includes(path.sep) && await executableExists(candidate)) {
      resolved = path.resolve(candidate);
      break;
    }
  }

  if (!resolved) {
    const pathEntries = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
    const searchDirectories = [...new Set([
      ...pathEntries,
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/usr/bin',
      '/bin',
      '/usr/sbin',
      '/sbin',
    ])];

    for (const directory of searchDirectories) {
      const candidate = path.join(directory, name);
      if (await executableExists(candidate)) {
        resolved = candidate;
        break;
      }
    }
  }

  binaryCache.set(cacheKey, { value: resolved, expiresAt: now + BINARY_CACHE_TTL_MS });
  return resolved;
}

export async function resolvePythonBinary(options: { privileged?: boolean; envOverride?: string } = {}): Promise<string | null> {
  if (!options.privileged && options.envOverride) {
    const override = await resolveBinary(options.envOverride, [options.envOverride]);
    if (override) {
      return override;
    }
  }

  for (const candidate of TRUSTED_PYTHON_CANDIDATES) {
    if (await executableExists(candidate)) {
      return candidate;
    }
  }

  if (options.privileged) {
    return null;
  }

  return resolveBinary('python3');
}

export async function stageScriptToTempDir(
  sourcePath: string,
  fileName: string,
  prefix = 'privacy-suite-stage-',
): Promise<{ stagedPath: string; cleanup: () => Promise<void> }> {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), prefix));
  try {
    await chmod(tempDir, 0o700);
    const stagedPath = path.join(tempDir, fileName);
    await copyFile(sourcePath, stagedPath);
    await chmod(stagedPath, 0o700);
    return {
      stagedPath,
      cleanup: async () => {
        await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
      },
    };
  } catch (error) {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
}

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\''`)}'`;
}

export interface RunCommandOptions {
  cwd?: string;
}

function safeWorkingDirectory(candidate?: string): string {
  if (candidate && candidate.trim()) {
    return candidate;
  }
  return process.env.HOME || os.homedir() || '/tmp';
}

export async function runProcess(command: string, args: string[], timeoutMs: number, options: RunCommandOptions = {}): Promise<ProcessResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: safeWorkingDirectory(options.cwd),
      env: {
        ...process.env,
        HOME: process.env.HOME || os.homedir(),
        PYTHONUNBUFFERED: '1',
      },
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        child.kill('SIGTERM');
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      settled = true;
      clearTimeout(timer);
      resolve({ code: 1, stdout, stderr: stderr || error.message });
    });

    child.on('close', (code) => {
      settled = true;
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

export async function runElevatedCommand(commandLine: string, timeoutMs: number, options: RunCommandOptions = {}): Promise<ProcessResult> {
  const cwd = safeWorkingDirectory(options.cwd);
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'privacy-suite-elevated-'));
  const scriptPath = path.join(tempDir, 'run.sh');
  const scriptBody = [
    '#!/bin/zsh',
    'set -e',
    `cd ${shellQuote(cwd)}`,
    commandLine,
    '',
  ].join('\n');

  try {
    await chmod(tempDir, 0o700);
    await writeFile(scriptPath, scriptBody, 'utf8');
    await chmod(scriptPath, 0o700);

    const appleScript = `do shell script ${JSON.stringify(`/bin/zsh ${shellQuote(scriptPath)}`)} with administrator privileges`;
    return await runProcess('osascript', ['-e', appleScript], timeoutMs, { cwd });
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
