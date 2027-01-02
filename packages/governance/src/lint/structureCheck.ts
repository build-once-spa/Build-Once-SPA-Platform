import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '../config/ruleModeEnums.ts';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';
import { checkTypeBarrelReExports } from './domainTypesCheck.ts';
import {
  BARREL_INDEX_FILE,
  findSourceDirectories,
  isAllowedLintFile,
  isTestFileName,
  TS_SOURCE_EXT,
} from './lintPathUtils.ts';
import { resolveDirectoryLandingReadmesMode } from './v250/directoryLandingReadmeCheck.ts';
import { checkDirectoryLandingReadmes, runRepoStaticChecks } from './repoStaticChecks.ts';
import { checkSpaSrcTopology } from './spaTopologyCheck.ts';
import { checkWorkflowStageDag } from './workflowDagCheck.ts';
import { runV249StructureChecks } from './v249/v249Checks.ts';
import { checkStrictTsConfig } from './tsconfigCheck.ts';
import { checkWorkspaceSourceConditions } from './workspaceTsconfigCheck.ts';
import { runV253StructureChecks } from './v253/v253Checks.ts';
import { checkRuntimeEngines } from './v257/runtimeEngineCheck.ts';

/** Per-file LOC, exported-class, and domain-type module summary collected during lint scanning. */
export interface FileStructureMetric {
  readonly relPath: string;
  readonly isTest: boolean;
  readonly loc: number;
  readonly rawLoc?: number;
  readonly modularLoc?: number;
  readonly logicalAstLoc?: number;
  readonly effectiveLoc?: number;
  readonly exportedClasses: number;
  readonly domainTypeHits?: readonly string[];
}

const TOP_LEVEL_INTEGRATION_TEST_RE = /(?:e2e|integration|wire|cdk|live|smoke|contract)/i;

const checkDirectoryStructure = (
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  const hits: string[] = [];
  const dirs = findSourceDirectories(rootDir, policy.sourceRoots, skipDirs, allowedDirs);

  for (const { dir, relDir, isRoot } of dirs) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const tsFiles = entries.filter(
      (e) => e.isFile() && e.name.endsWith(TS_SOURCE_EXT) && !e.name.endsWith(DTS_EXTENSION) && !isTestFileName(e.name),
    );
    const subdirs = entries.filter(
      (e) => e.isDirectory() && !skipDirs.has(e.name) && !e.name.startsWith('__'),
    );

    const banInternalBarrels = policy.granularImports.mode !== RULE_MODE.OFF && policy.granularImports.checkNoUndeclaredBarrelFile;
    if (!isRoot && policy.requireBarrels && !banInternalBarrels && tsFiles.length > 0 && !tsFiles.some((e) => e.name === BARREL_INDEX_FILE)) {
      hits.push(`${relDir}: missing barrel index.ts (RFC-001-BARREL-EXPORTS)`);
    }

    if (policy.noSiblingShims) {
      for (const sub of subdirs) {
        if (sub.name !== 'index' && tsFiles.some((e) => e.name === `${sub.name}${TS_SOURCE_EXT}`)) {
          hits.push(`${relDir}/${sub.name}.ts: duplicate sibling shim alongside ${relDir}/${sub.name}/ (RFC-001-NO-SIBLING-SHIMS)`);
        }
      }
    }

    const nonIndexCount = tsFiles.filter((e) => e.name !== BARREL_INDEX_FILE).length;
    if (policy.maxFilesPerDir > 0 && nonIndexCount > policy.maxFilesPerDir) {
      hits.push(`${relDir}: flat directory sprawl (${nonIndexCount} non-test .ts files exceeds ${policy.maxFilesPerDir}; RFC-001-COHESIVE-DIR-BOUNDARIES)`);
    }
  }

  return hits;
};

const checkTopLevelTests = (
  dir: string,
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  hits: string[],
): void => {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      checkTopLevelTests(full, rootDir, skipDirs, allowedFiles, hits);
      continue;
    }

    const rel = path.relative(rootDir, full).replace(/\\/g, '/');
    if (!isTestFileName(entry.name) || TOP_LEVEL_INTEGRATION_TEST_RE.test(rel)) continue;
    if (!isAllowedLintFile(rel, allowedFiles)) {
      hits.push(`${rel}: unit test in top-level tests/ should be co-located under __tests__/ (RFC-001-COLOCATED-UNIT-TESTS)`);
    }
  }
};

/** Counts top-level exported class declarations in a TypeScript SourceFile. */
export const countExportedClasses = (ts: typeof TsModule, sf: TsModule.SourceFile): number => {
  let count = 0;

  for (const stmt of sf.statements) {
    if (!ts.isClassDeclaration(stmt) || !ts.canHaveModifiers(stmt)) continue;
    if (ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) count += 1;
  }

  return count;
};

/** Checks RFC-001 LOC ceilings, class cohesion, barrels, sibling shims, tsconfig strictness, and test layout. */
export const checkRepoStructure = (
  ts: typeof TsModule, rootDir: string, metrics: readonly FileStructureMetric[],
  skipDirs: ReadonlySet<string>, policy: ResolvedLintStructureConfig,
): string[] => {
  const structureActive = policy.mode !== RULE_MODE.OFF;
  const spaMode = policy.spaSrcTopology.mode;
  const landingMode = resolveDirectoryLandingReadmesMode(policy);
  if (!structureActive && spaMode === RULE_MODE.OFF && landingMode === RULE_MODE.OFF) return [];

  const allowedFiles = new Set(policy.allowedFiles);
  const allowedDirs = new Set(policy.allowedDirs.map((d) => d.replace(/\\/g, '/')));
  const hits: string[] = [];

  if (structureActive) {
    for (const m of metrics) {
      if (m.isTest || isAllowedLintFile(m.relPath, allowedFiles)) continue;
      const effectiveLoc = m.effectiveLoc ?? m.loc;
      const locSummary =
        m.rawLoc !== undefined && m.rawLoc !== effectiveLoc
          ? `${effectiveLoc} effective LOC (raw ${m.rawLoc})`
          : `${effectiveLoc} LOC`;

      if (policy.hardMaxLoc > 0 && effectiveLoc > policy.hardMaxLoc) {
        hits.push(`${m.relPath}:1: file has ${locSummary} (exceeds ${policy.hardMaxLoc} LOC hard ceiling; RFC-001-MODULARITY-CEILING)`);
      } else if (policy.softMaxLoc > 0 && effectiveLoc > policy.softMaxLoc) {
        hits.push(`${m.relPath}:1: file has ${locSummary} (exceeds ${policy.softMaxLoc} LOC target; RFC-001-MODULARITY-TARGET)`);
      }
      if (policy.oneClassPerFile && m.exportedClasses > 1) {
        hits.push(`${m.relPath}:1: file exports ${m.exportedClasses} classes (max 1 per file; RFC-001-ONE-CLASS-PER-FILE)`);
      }
      if (m.domainTypeHits && m.domainTypeHits.length > 0) hits.push(...m.domainTypeHits);
    }

    hits.push(...checkDirectoryStructure(rootDir, skipDirs, allowedDirs, policy));
    hits.push(...checkTypeBarrelReExports(rootDir, skipDirs, allowedDirs, allowedFiles, policy));
    if (policy.requireColocatedUnitTests) checkTopLevelTests(path.join(rootDir, 'tests'), rootDir, skipDirs, allowedFiles, hits);

    hits.push(
      ...checkStrictTsConfig(ts, rootDir, policy), ...checkWorkspaceSourceConditions(ts, rootDir, policy),
      ...runRepoStaticChecks(rootDir, allowedFiles, policy),
      ...checkWorkflowStageDag(rootDir, allowedFiles, policy),
      ...runV249StructureChecks(ts, rootDir, skipDirs, allowedFiles, allowedDirs, policy),
      ...runV253StructureChecks(ts, rootDir, skipDirs, allowedFiles, policy),
      ...checkRuntimeEngines(rootDir, allowedFiles, policy),
    );
  }

  if (spaMode !== RULE_MODE.OFF) hits.push(...checkSpaSrcTopology(ts, rootDir, policy.spaSrcTopology, {
    skipDirs,
    allowedFiles,
    allowedDirs,
  }));
  if (landingMode !== RULE_MODE.OFF) hits.push(...checkDirectoryLandingReadmes(rootDir, skipDirs, allowedDirs, allowedFiles, policy));
  return hits;
};
