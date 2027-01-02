import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintStructureConfig } from '#config/types/structurePolicy.ts';
import { auditCoverageScope } from '#coverage-gate/coverageScopeAudit.ts';
import { checkHandoffFreshness } from '#handoff/handoffFreshness.ts';
import { collectTsFiles } from '../lintPathUtils.ts';
import { checkAssignAtStartTemplates } from './assignAtStartCheck.ts';
import { checkCompositionRootDefaults } from './compositionRootConfigCheck.ts';
import { checkLivingPackageDocsSync } from './livingDocsSyncCheck.ts';
import { checkMirroredUnitTests } from './mirroredTestsCheck.ts';
import { checkClickableReferences, checkExplicitMergeQueueArtifacts } from './referenceAndQueueCheck.ts';
import { checkSubpathAbsoluteImports } from './subpathImportsCheck.ts';
import { checkLivingVisualDocs } from './visualDocsCheck.ts';

const collectRelativeTsFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  return collectTsFiles(rootDir, skipDirs).map((abs) => path.relative(rootDir, abs).replace(/\\/g, '/'));
};

/** Runs opt-in v2.49 structural, coverage-scope, import, config-root, docs, and handoff checks. */
export const runV249StructureChecks = (
  ts: typeof TsModule,
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  const hits: string[] = [];
  const needsTsFiles = policy.subpathAbsoluteImports || policy.compositionRootDefaults;
  const relTsFiles = needsTsFiles ? collectRelativeTsFiles(rootDir, skipDirs) : [];

  if (policy.requireMirroredUnitTests) {
    hits.push(...checkMirroredUnitTests(ts, rootDir, skipDirs, {
      sourceRoots: policy.sourceRoots,
      allowedFiles,
      allowedDirs,
    }));
  }

  if (policy.coverageScopeAudit) {
    const scope = auditCoverageScope({
      rootDir,
      sourceRoots: policy.sourceRoots,
      includes: policy.coverageIncludes,
      excludes: policy.coverageExcludes,
      skipDirs,
      documentedExclusions: policy.coverageDocumentedExclusions,
    });
    hits.push(...scope.violations);
  }

  if (policy.subpathAbsoluteImports) {
    hits.push(
      ...checkSubpathAbsoluteImports(ts, rootDir, relTsFiles, {
        maxRelativeDepth: policy.maxRelativeDepth,
        forbidTsConfigPaths: policy.forbidTsConfigPaths,
        allowedFiles,
        allowedDirs,
        skipDirs,
      }),
    );
  }

  if (policy.compositionRootDefaults) {
    hits.push(
      ...checkCompositionRootDefaults(ts, rootDir, relTsFiles, {
        ...(policy.compositionRootGlobs.length > 0 ? { compositionRootGlobs: policy.compositionRootGlobs } : {}),
        ...(policy.envAllowedGlobs.length > 0 ? { envAllowedGlobs: policy.envAllowedGlobs } : {}),
        ...(policy.forbiddenRepoPatterns.length > 0 ? { forbiddenRepoPatterns: policy.forbiddenRepoPatterns } : {}),
        allowedFiles,
      }),
    );
  }

  if (policy.livingDocsSync) hits.push(...checkLivingPackageDocsSync(rootDir, { skipDirs, allowedFiles }));
  if (policy.handoffFreshness) {
    hits.push(
      ...checkHandoffFreshness({
        rootDir,
        handoffPath: policy.handoffPath,
        staleHandoffHours: policy.staleHandoffHours,
      }).violations,
    );
  }

  if (policy.assignAtStart) hits.push(...checkAssignAtStartTemplates(rootDir));
  if (policy.clickableReferences) hits.push(...checkClickableReferences(rootDir, { skipDirs }));
  if (policy.explicitMergeQueues) hits.push(...checkExplicitMergeQueueArtifacts(rootDir));
  if (policy.livingVisualDocs) hits.push(...checkLivingVisualDocs(rootDir, { skipDirs }));

  return hits;
};
