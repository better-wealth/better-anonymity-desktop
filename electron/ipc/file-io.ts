import { access, copyFile, lstat, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export function sanitizeRelativeExportPath(input: string): string {
  const normalizedInput = input.replace(/\\/g, '/').trim();
  const normalized = path.posix.normalize(normalizedInput);
  if (!normalized || normalized === '.' || normalized.startsWith('../') || normalized.includes('/../') || path.posix.isAbsolute(normalized)) {
    throw new Error(`Invalid export path: ${input}`);
  }
  return normalized;
}

export interface AtomicWriteTextFileOptions {
  backupOnOverwrite?: boolean;
}

export interface AtomicWriteTextFileResult {
  bytesWritten: number;
  backupPath?: string;
}

export interface TextFileLike {
  relativePath: string;
  content: string;
}

function tempFilePathFor(destinationPath: string): string {
  const directory = path.dirname(destinationPath);
  const fileName = path.basename(destinationPath);
  const nonce = `${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return path.join(directory, `.${fileName}.tmp-${nonce}`);
}

export async function atomicWriteTextFile(
  destinationPath: string,
  content: string,
  options: AtomicWriteTextFileOptions = {},
): Promise<AtomicWriteTextFileResult> {
  const tempPath = tempFilePathFor(destinationPath);
  let backupPath: string | undefined;

  try {
    if (options.backupOnOverwrite) {
      try {
        await access(destinationPath);
        backupPath = `${destinationPath}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`;
        await copyFile(destinationPath, backupPath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw error;
        }
      }
    }

    await writeFile(tempPath, content, 'utf8');
    await rename(tempPath, destinationPath);

    return {
      bytesWritten: Buffer.byteLength(content, 'utf8'),
      backupPath,
    };
  } finally {
    await rm(tempPath, { force: true }).catch(() => undefined);
  }
}

export function sumTextFileBytes(files: TextFileLike[]): number {
  return files.reduce((total, file) => total + Buffer.byteLength(file.content, 'utf8'), 0);
}

export function assertTextBundleWithinLimit(totalBytes: number, maxTotalBytes: number, label: string): void {
  if (maxTotalBytes > 0 && totalBytes > maxTotalBytes) {
    throw new Error(`Refusing to ${label}: total size ${totalBytes} bytes exceeds limit ${maxTotalBytes} bytes.`);
  }
}

export async function assertImportPathHasNoSymlinks(rootDirectory: string, relativePath: string): Promise<string> {
  const safeRelativePath = sanitizeRelativeExportPath(relativePath);
  const resolvedRoot = path.resolve(rootDirectory);
  const segments = safeRelativePath.split('/').filter(Boolean);
  let currentPath = resolvedRoot;

  const rootStats = await lstat(resolvedRoot);
  if (rootStats.isSymbolicLink()) {
    throw new Error('Refusing to import bundle: selected directory is a symbolic link.');
  }

  for (const segment of segments) {
    currentPath = path.join(currentPath, segment);
    const stats = await lstat(currentPath);
    if (stats.isSymbolicLink()) {
      throw new Error(`Refusing to import ${relativePath}: symbolic links are not allowed.`);
    }
  }

  return currentPath;
}
