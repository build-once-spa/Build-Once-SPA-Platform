import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { collectRepoBundleSpace, runTimedCommands } from './repoBundleMetrics.ts';
import { collectRepoEncapsulationMetrics } from './repoCodeMetrics.ts';
import { collectPackageMetadataCompleteness, discoverRepoPackageDirs } from './repoPackageMetaMetrics.ts';
import { collectRepoTopologyMetrics } from './repoTopologyMetrics.ts';
import type {
  CaptureRepoMetricsOptions,
  RepoMetricsCaptureReport,
  RepoMetricsSnapshot,
} from './repoMetricsModel.ts';

const resolveRepoName = (rootDir: string): string => {
  const pkgPath = path.join(rootDir, 'package.json');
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

  return {
    repoName: resolveRepoName(absRoot),
    rootDir: absRoot,
    topology,
    encapsulation,
    bundleSpace,
    packageMetadata,
    commands,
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
    schemaVersion: '1.0',
    capturedAt: now.toISOString(),
    repos,
  };
};
