import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import { FALLBACK_SEMVER } from '@build-once-spa/contracts/governance';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { collectRepoBundleSpace, runTimedCommands } from './repoBundleMetrics.ts';
import { collectRepoEncapsulationMetrics } from './repoCodeMetrics.ts';
import { collectRepoExtendedMetrics } from './repoExtendedMetrics.ts';
import { collectPackageMetadataCompleteness, discoverRepoPackageDirs } from './repoPackageMetaMetrics.ts';
import { collectRepoTopologyMetrics } from './repoTopologyMetrics.ts';
import type {
  CaptureRepoMetricsOptions,
  RepoMetricsCaptureReport,
  RepoMetricsSnapshot,
} from './repoMetricsModel.ts';

const resolveToolVersion = (): string => {
  try {
    const pkgPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../package.json');
    const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      const version = Reflect.get(parsed, 'version');
      if (typeof version === 'string' && version.trim().length > 0) return version.trim();
    }
  } catch {
    return FALLBACK_SEMVER;
  }
  return FALLBACK_SEMVER;
};

const resolveGitCommitSha = (rootDir: string): string | null => {
  try {
    const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.IGNORE],
    }).trim();
    return sha.length > 0 ? sha : null;
  } catch {
    return null;
  }
};

const resolveRepoName = (rootDir: string): string => {
  const pkgPath = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (fs.existsSync(pkgPath)) {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        const name = Reflect.get(parsed, 'name');
        if (typeof name === 'string' && name.trim().length > 0) return name.trim();
      }
    } catch {
      return path.basename(rootDir) || 'repo';
    }
  }
  return path.basename(rootDir) || 'repo';
};

const captureSingleRepo = async (
  absRoot: string,
  options: CaptureRepoMetricsOptions,
): Promise<RepoMetricsSnapshot> => {
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
    throw new Error(`Metrics root directory does not exist: ${absRoot}`);
  }

  const tsMod = (await import('typescript')).default;
  const skipDirsList = options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs;
  const skipDirs = new Set(skipDirsList);
  const allTsFiles = collectTsFiles(absRoot, skipDirs);
  const pkgDirs = discoverRepoPackageDirs(absRoot, skipDirs);

  const topology = await collectRepoTopologyMetrics(tsMod, absRoot, allTsFiles, skipDirsList);
  const encapsulation = collectRepoEncapsulationMetrics(tsMod, absRoot, allTsFiles);
  const bundleSpace = collectRepoBundleSpace(absRoot, pkgDirs, {
    ...(options.distDirs !== undefined ? { distDirs: options.distDirs } : {}),
    ...(options.pack !== undefined ? { pack: options.pack } : {}),
    ...(options.packRunner !== undefined ? { packRunner: options.packRunner } : {}),
  });
  const packageMetadata = collectPackageMetadataCompleteness(pkgDirs);
  const commands = runTimedCommands(absRoot, options.commands ?? [], options.commandRunner);

  const extended = options.extended
    ? await collectRepoExtendedMetrics(absRoot, allTsFiles, bundleSpace, commands, options.lintRunner)
    : undefined;

  return {
    repoName: resolveRepoName(absRoot),
    rootDir: absRoot,
    repoCommitSha: resolveGitCommitSha(absRoot),
    topology,
    encapsulation,
    bundleSpace,
    packageMetadata,
    commands,
    ...(extended !== undefined ? { extended } : {}),
  };
};

/** Captures deterministic topology, encapsulation, bundle, manifest, and command metrics across 1+ repo roots. */
export const captureRepoMetrics = async (
  options: CaptureRepoMetricsOptions = {},
): Promise<RepoMetricsCaptureReport> => {
  const rawRoots = options.roots && options.roots.length > 0 ? options.roots : ['.'];
  const uniqueRoots = [...new Set(rawRoots.map((r) => path.resolve(r)))];
  const repos: RepoMetricsSnapshot[] = [];

  for (const absRoot of uniqueRoots) {
    repos.push(await captureSingleRepo(absRoot, options));
  }

  const now = options.now ? options.now() : new Date();
  return {
    schemaVersion: '1.1',
    capturedAt: now.toISOString(),
    toolVersion: resolveToolVersion(),
    captureCommand: options.captureCommand ?? 'captureRepoMetrics',
    repos,
  };
};
