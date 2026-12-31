import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintStructureConfig } from '#config/types/structurePolicy.ts';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { checkWorkspaceSubpathExports } from '#lint/workspaceExports/workspaceSubpathExportsCheck.ts';
import { checkCleanNpmTarballConfig } from './cleanTarballCheck.ts';
import { checkNoUnnecessaryJsFiles } from './noUnnecessaryJsCheck.ts';
import { checkExplicitPackageBoundaries } from './packageBoundariesCheck.ts';
import { checkPackageMetadataHygiene } from './packageMetadataCheck.ts';

/** Runs v2.53 package boundary, clean npm tarball, and unnecessary JS-family file checks. */
export const runV253StructureChecks = (
  ts: typeof TsModule,
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  const hits: string[] = [];

  if (policy.explicitPackageBoundaries) {
    const relTsFiles = collectTsFiles(rootDir, skipDirs).map((abs) => path.relative(rootDir, abs).replace(/\\/g, '/'));
    hits.push(...checkExplicitPackageBoundaries(ts, rootDir, relTsFiles, allowedFiles));
    hits.push(...checkWorkspaceSubpathExports(ts, rootDir, { skipDirs }).violations);
  }

  if (policy.cleanNpmTarball) {
    hits.push(...checkCleanNpmTarballConfig(rootDir, allowedFiles));
  }

  if (policy.packageMetadataHygiene) {
    hits.push(...checkPackageMetadataHygiene(rootDir, allowedFiles));
  }

  if (policy.noUnnecessaryJsFiles) {
    hits.push(...checkNoUnnecessaryJsFiles(rootDir, skipDirs, allowedFiles, policy.jsFileAllowlist));
  }

  return hits;
};
