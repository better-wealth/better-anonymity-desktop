import { mkdir, readFile, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import {
  assertImportPathHasNoSymlinks,
  assertTextBundleWithinLimit,
  atomicWriteTextFile,
  sumTextFileBytes,
} from '../file-io.js';

describe('file-io bundle guards', () => {
  let tempRoot = '';

  beforeEach(async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), 'privacy-suite-file-io-'));
  });

  afterEach(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  it('writes atomically and creates a backup when requested', async () => {
    const filePath = path.join(tempRoot, 'config.json');
    await atomicWriteTextFile(filePath, '{"ok":true}');
    const result = await atomicWriteTextFile(filePath, '{"ok":false}', { backupOnOverwrite: true });

    expect(result.backupPath).toBeTruthy();
    expect(await readFile(filePath, 'utf8')).toBe('{"ok":false}');
    expect(await readFile(result.backupPath!, 'utf8')).toBe('{"ok":true}');
  });

  it('rejects symlinked imports', async () => {
    const realDir = path.join(tempRoot, 'real');
    await mkdir(realDir, { recursive: true });
    const targetFile = path.join(realDir, 'config.json');
    await atomicWriteTextFile(targetFile, '{"runtime":{}}');
    const linkedFile = path.join(tempRoot, 'config.json');
    await symlink(targetFile, linkedFile);

    await expect(assertImportPathHasNoSymlinks(tempRoot, 'config.json')).rejects.toThrow('symbolic links are not allowed');
  });

  it('enforces total bundle byte limits', () => {
    const totalBytes = sumTextFileBytes([
      { relativePath: 'a.txt', content: 'alpha' },
      { relativePath: 'b.txt', content: 'beta' },
    ]);

    expect(totalBytes).toBeGreaterThan(0);
    expect(() => assertTextBundleWithinLimit(totalBytes, totalBytes - 1, 'import bundle')).toThrow('exceeds limit');
    expect(() => assertTextBundleWithinLimit(totalBytes, totalBytes, 'import bundle')).not.toThrow();
  });
});
