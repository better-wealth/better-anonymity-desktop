import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { dialog, ipcMain, type OpenDialogOptions, type SaveDialogOptions } from 'electron';
import { runMultitorCommand } from '../backend/multitor/service.js';
import type {
  ChooseFileRequest,
  ChooseFileResult,
  ExportTextFilesRequest,
  ExportTextFilesResult,
  ImportTextBundleRequest,
  ImportTextBundleResult,
  ReadTextFileRequest,
  ReadTextFileResult,
  SaveTextFileRequest,
  SaveTextFileResult,
  ValidateMultitorBundleRequest,
  ValidateMultitorBundleResult,
} from '../backend/core/ipc-contract.js';
import {
  DEFAULT_EXPORT_TOTAL_MAX_BYTES,
  DEFAULT_IMPORT_MAX_BYTES,
  DEFAULT_IMPORT_TOTAL_MAX_BYTES,
  getActiveWindow,
  helperErrorFields,
  resolveInsideDirectory,
  sanitizeRelativeExportPath,
} from './support.js';
import {
  assertImportPathHasNoSymlinks,
  assertTextBundleWithinLimit,
  atomicWriteTextFile,
  sumTextFileBytes,
} from './file-io.js';

async function showSaveDialogForText(request: SaveTextFileRequest) {
  const defaultPath = request.defaultPath ?? (request.defaultFileName ? path.join(os.homedir(), 'Documents', request.defaultFileName) : undefined);
  const options: SaveDialogOptions = {
    title: request.title,
    buttonLabel: request.buttonLabel,
    defaultPath,
    filters: request.filters,
  };
  const activeWindow = getActiveWindow();
  return activeWindow ? dialog.showSaveDialog(activeWindow, options) : dialog.showSaveDialog(options);
}

async function showDirectoryDialog(optionsInput: { title: string; buttonLabel?: string; defaultPath?: string; allowCreate?: boolean }) {
  const options: OpenDialogOptions = {
    title: optionsInput.title,
    buttonLabel: optionsInput.buttonLabel,
    defaultPath: optionsInput.defaultPath,
    properties: optionsInput.allowCreate ? ['openDirectory', 'createDirectory'] : ['openDirectory'],
  };
  const activeWindow = getActiveWindow();
  return activeWindow ? dialog.showOpenDialog(activeWindow, options) : dialog.showOpenDialog(options);
}

async function showFileDialog(request: ChooseFileRequest | ReadTextFileRequest) {
  const options: OpenDialogOptions = {
    title: request.title,
    buttonLabel: request.buttonLabel,
    properties: ['openFile'],
    filters: request.filters,
  };
  const activeWindow = getActiveWindow();
  return activeWindow ? dialog.showOpenDialog(activeWindow, options) : dialog.showOpenDialog(options);
}

async function handleSaveTextFile(request: SaveTextFileRequest): Promise<SaveTextFileResult> {
  const result = await showSaveDialogForText(request);

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  try {
    await mkdir(path.dirname(result.filePath), { recursive: true });
    const writeResult = await atomicWriteTextFile(result.filePath, request.content, {
      backupOnOverwrite: request.overwriteStrategy === 'backup',
    });
    return {
      canceled: false,
      filePath: result.filePath,
      bytesWritten: writeResult.bytesWritten,
      backupPath: writeResult.backupPath,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save file.';
    return {
      canceled: false,
      filePath: result.filePath,
      ...helperErrorFields('file_io_error', message),
    };
  }
}

async function handleExportTextFiles(request: ExportTextFilesRequest): Promise<ExportTextFilesResult> {
  const directorySelection = await showDirectoryDialog({
    title: request.title,
    buttonLabel: request.buttonLabel,
    defaultPath: request.defaultPath,
    allowCreate: true,
  });

  if (directorySelection.canceled || !directorySelection.filePaths[0]) {
    return { canceled: true };
  }

  const selectedDirectory = directorySelection.filePaths[0];
  let exportDirectory = selectedDirectory;
  if (request.suggestedFolderName?.trim()) {
    try {
      exportDirectory = resolveInsideDirectory(selectedDirectory, request.suggestedFolderName.trim());
    } catch (error) {
      return {
        canceled: false,
        ...helperErrorFields('file_io_error', error instanceof Error ? error.message : 'Invalid export folder name.'),
      };
    }
  }

  try {
    const resolvedExportDirectory = path.resolve(exportDirectory);
    const totalBytes = sumTextFileBytes(request.files);
    const maxTotalBytes = request.maxTotalBytes && request.maxTotalBytes > 0
      ? request.maxTotalBytes
      : DEFAULT_EXPORT_TOTAL_MAX_BYTES;
    assertTextBundleWithinLimit(totalBytes, maxTotalBytes, 'export bundle');

    await mkdir(resolvedExportDirectory, { recursive: true });
    const writtenFiles: string[] = [];
    const backupFiles: string[] = [];

    for (const entry of request.files) {
      const destinationPath = resolveInsideDirectory(resolvedExportDirectory, entry.relativePath);
      await mkdir(path.dirname(destinationPath), { recursive: true });
      const writeResult = await atomicWriteTextFile(destinationPath, entry.content, {
        backupOnOverwrite: request.overwriteStrategy === 'backup',
      });
      writtenFiles.push(destinationPath);
      if (writeResult.backupPath) {
        backupFiles.push(writeResult.backupPath);
      }
    }

    return {
      canceled: false,
      directoryPath: resolvedExportDirectory,
      writtenFiles,
      backupFiles,
      totalBytes,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to export files.';
    return {
      canceled: false,
      directoryPath: exportDirectory,
      writtenFiles: [],
      backupFiles: [],
      ...helperErrorFields('file_io_error', message),
    };
  }
}

async function handleReadTextFile(request: ReadTextFileRequest): Promise<ReadTextFileResult> {
  const result = await showFileDialog(request);

  if (result.canceled || !result.filePaths[0]) {
    return { canceled: true };
  }

  const filePath = result.filePaths[0];

  try {
    const content = await readFile(filePath, 'utf8');
    return {
      canceled: false,
      filePath,
      content,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to read file.';
    return {
      canceled: false,
      filePath,
      ...helperErrorFields('file_io_error', message),
    };
  }
}

async function handleValidateMultitorBundle(request: ValidateMultitorBundleRequest): Promise<ValidateMultitorBundleResult> {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'privacy-suite-multitor-validate-'));

  try {
    for (const entry of request.files) {
      const destinationPath = resolveInsideDirectory(tempRoot, entry.relativePath);
      await mkdir(path.dirname(destinationPath), { recursive: true });
      await atomicWriteTextFile(destinationPath, entry.content);
    }

    const configPath = resolveInsideDirectory(tempRoot, 'config.json');
    const envelope = await runMultitorCommand({
      tool: 'multitor',
      action: 'validate',
      engine: request.engine,
      payload: { externalConfigPath: configPath },
      timeoutMs: request.timeoutMs,
    });

    return { envelope };
  } catch (error) {
    return {
      envelope: {
        ok: false,
        tool: 'multitor',
        action: 'validate',
        timestamp: new Date().toISOString(),
        message: 'Failed to stage the generated Multi-Tor bundle for validation.',
        warnings: [],
        error: {
          type: 'validation_staging_failed',
          message: error instanceof Error ? error.message : 'Failed to stage generated bundle.',
        },
        meta: {
          engine: request.engine,
        },
      },
    };
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

async function handleImportTextBundle(request: ImportTextBundleRequest): Promise<ImportTextBundleResult> {
  const directorySelection = await showDirectoryDialog({
    title: request.title,
    buttonLabel: request.buttonLabel,
    defaultPath: request.defaultPath,
    allowCreate: false,
  });

  if (directorySelection.canceled || !directorySelection.filePaths[0]) {
    return { canceled: true };
  }

  const selectedDirectory = path.resolve(directorySelection.filePaths[0]);
  const expectedFiles = (request.expectedFiles ?? []).map((item) => item.trim()).filter(Boolean);
  const requestedRelativePaths = Array.from(new Set([request.manifestFileName?.trim(), ...expectedFiles].filter((item): item is string => Boolean(item))));
  const maxBytesPerFile = request.maxBytesPerFile && request.maxBytesPerFile > 0
    ? request.maxBytesPerFile
    : DEFAULT_IMPORT_MAX_BYTES;
  const maxTotalBytes = request.maxTotalBytes && request.maxTotalBytes > 0
    ? request.maxTotalBytes
    : DEFAULT_IMPORT_TOTAL_MAX_BYTES;

  try {
    const files: ImportTextBundleResult['files'] = [];
    const missingFiles: string[] = [];
    let totalBytes = 0;

    for (const relativePath of requestedRelativePaths) {
      try {
        const absolutePath = await assertImportPathHasNoSymlinks(selectedDirectory, relativePath);
        const buffer = await readFile(absolutePath);
        if (buffer.byteLength > maxBytesPerFile) {
          throw new Error(`Refusing to import ${relativePath}: file exceeds ${maxBytesPerFile} bytes.`);
        }
        totalBytes += buffer.byteLength;
        assertTextBundleWithinLimit(totalBytes, maxTotalBytes, 'import bundle');
        files?.push({
          relativePath: sanitizeRelativeExportPath(relativePath),
          absolutePath,
          content: buffer.toString('utf8'),
          byteLength: buffer.byteLength,
        });
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
          missingFiles.push(relativePath);
          continue;
        }
        throw error;
      }
    }

    return {
      canceled: false,
      directoryPath: selectedDirectory,
      files: files ?? [],
      missingFiles,
      totalBytes,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to import bundle.';
    return {
      canceled: false,
      directoryPath: selectedDirectory,
      files: [],
      missingFiles: [],
      ...helperErrorFields('file_io_error', message),
    };
  }
}

export function registerFileIpcHandlers(): void {
  ipcMain.handle('privacy-suite:choose-file', async (_event, request: ChooseFileRequest): Promise<ChooseFileResult> => {
    const result = await showFileDialog(request);

    if (result.canceled || !result.filePaths[0]) {
      return { canceled: true };
    }

    return {
      canceled: false,
      filePath: result.filePaths[0],
    };
  });
  ipcMain.handle('privacy-suite:save-text-file', async (_event, request: SaveTextFileRequest) => handleSaveTextFile(request));
  ipcMain.handle('privacy-suite:export-text-files', async (_event, request: ExportTextFilesRequest) => handleExportTextFiles(request));
  ipcMain.handle('privacy-suite:read-text-file', async (_event, request: ReadTextFileRequest) => handleReadTextFile(request));
  ipcMain.handle('privacy-suite:import-text-bundle', async (_event, request: ImportTextBundleRequest) => handleImportTextBundle(request));
  ipcMain.handle('privacy-suite:validate-multitor-bundle', async (_event, request: ValidateMultitorBundleRequest) => handleValidateMultitorBundle(request));
}
