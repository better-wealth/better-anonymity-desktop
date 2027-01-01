import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { constants as fsConstants } from 'node:fs';
import { access, chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';

export interface ProcessResult {
  code: number;
  stdout: string;
  stderr: string;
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
  const directCandidates = extraCandidates.filter(Boolean);
  for (const candidate of directCandidates) {
    if (candidate.includes(path.sep) && await executableExists(candidate)) {
      return path.resolve(candidate);
    }
  }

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
      return candidate;
    }
  }

  return null;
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

  await writeFile(scriptPath, scriptBody, 'utf8');
  await chmod(scriptPath, 0o700);

  const appleScript = `do shell script ${JSON.stringify(`/bin/zsh ${shellQuote(scriptPath)}`)} with administrator privileges`;
  const result = await runProcess('osascript', ['-e', appleScript], timeoutMs, { cwd });

  void rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  return result;
}
