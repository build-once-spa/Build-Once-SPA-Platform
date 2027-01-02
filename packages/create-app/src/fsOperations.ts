import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import type {
  DriftEntry,
  ScaffoldPlan,
  SyncCheckResult,
  WriteScaffoldResult,
} from '#create-app/types';

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage']);

const collectRelativeFiles = async (rootDir: string, currentDir = rootDir): Promise<string[]> => {
  let entries;
  try {
    entries = await fs.readdir(currentDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const files: string[] = [];
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectRelativeFiles(rootDir, fullPath)));
    } else if (entry.isFile()) {
      files.push(path.relative(rootDir, fullPath).split(path.sep).join('/'));
    }
  }
  return files.sort();
};

/** Writes a deterministic scaffold plan to disk (or returns dry-run metadata without writing). */
export const writeScaffold = async (
  plan: ScaffoldPlan,
  targetDir: string,
  dryRun = false,
): Promise<WriteScaffoldResult> => {
  const resolvedDir = path.resolve(targetDir);
  const writtenFiles = plan.files.map((file) => file.path);

  if (!dryRun) {
    await fs.mkdir(resolvedDir, { recursive: true });
    for (const file of plan.files) {
      const destPath = path.join(resolvedDir, file.path);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.writeFile(destPath, file.content, 'utf8');
    }
  }

  return {
    targetDir: resolvedDir,
    config: plan.config,
    writtenFiles,
    dryRun,
  };
};

/** Verifies whether `targetDir` matches the exact deterministic output of `plan`. */
export const checkScaffoldSync = async (
  plan: ScaffoldPlan,
  targetDir: string,
): Promise<SyncCheckResult> => {
  const resolvedDir = path.resolve(targetDir);
  const expectedByPath = new Map(plan.files.map((file) => [file.path, file.content]));
  const diskFiles = await collectRelativeFiles(resolvedDir);
  const diskSet = new Set(diskFiles);
  const drift: DriftEntry[] = [];

  for (const file of plan.files) {
    if (!diskSet.has(file.path)) {
      drift.push({ path: file.path, kind: 'missing' });
      continue;
    }
    const actualContent = await fs.readFile(path.join(resolvedDir, file.path), 'utf8');
    if (actualContent !== file.content) {
      drift.push({ path: file.path, kind: 'modified' });
    }
  }

  for (const diskFile of diskFiles) {
    if (!expectedByPath.has(diskFile)) {
      drift.push({ path: diskFile, kind: 'extra' });
    }
  }

  return {
    inSync: drift.length === 0,
    targetDir: resolvedDir,
    config: plan.config,
    drift,
  };
};

/** Runs `npm install` inside `targetDir` when `--install` is explicitly requested. */
export const runNpmInstall = (targetDir: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const child = spawn(command, ['install'], {
      cwd: path.resolve(targetDir),
      stdio: STDIO_MODE.INHERIT,
      shell: false,
    });

    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`npm install exited with code ${code ?? 'unknown'}.`));
      }
    });
  });
};
