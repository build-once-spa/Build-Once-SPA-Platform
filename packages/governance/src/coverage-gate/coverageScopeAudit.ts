import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_LINT_CONFIG } from '../config/defaults/lintDefaults.ts';
import {
  BARREL_INDEX_FILE,
  findSourceDirectories,
  isTestFileName,
  TS_SOURCE_EXT,
} from '../lint/lintPathUtils.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

/** Input options for auditing `coverage.includes` completeness against active source directories. */
export interface CoverageScopeAuditOptions {
  readonly rootDir: string;
  readonly sourceRoots: readonly string[];
  readonly includes: readonly string[];
  readonly excludes?: readonly string[];
  readonly skipDirs?: ReadonlySet<string>;
  readonly documentedExclusions?: readonly string[];
}

/** Structured result reporting active, covered, documented-excluded, and omitted directories. */
export interface CoverageScopeAuditResult {
  readonly ok: boolean;
  readonly checkedDirs: readonly string[];
  readonly coveredDirs: readonly string[];
  readonly excludedDirs: readonly string[];
  readonly omittedDirs: readonly string[];
  readonly violations: readonly string[];
}

const NON_BEHAVIORAL_BASENAMES: ReadonlySet<string> = new Set([BARREL_INDEX_FILE, 'types.ts']);
const NON_BEHAVIORAL_DIR_SEGMENTS: ReadonlySet<string> = new Set(['tests', '__tests__', 'types']);

const normalizeGlob = (glob: string): string => {
  return glob.replace(/\\/g, '/').replace(/^\.\//, '');
};

const isNonBehavioralDir = (relDir: string): boolean => {
  return relDir.split('/').some((seg) => NON_BEHAVIORAL_DIR_SEGMENTS.has(seg));
};

const isDocumentedExclusion = (relDir: string, documented: readonly string[]): boolean => {
  for (const raw of documented) {
    const pattern = normalizeGlob(raw).replace(/\/+$/, '');
    if (pattern.length === 0) continue;

    if (pattern.includes('*') || pattern.includes('?')) {
      if (matchesGlobPatterns(relDir, [pattern]) || matchesGlobPatterns(`${relDir}/index.ts`, [pattern])) {
        return true;
      }
      continue;
    }

    if (relDir === pattern || relDir.startsWith(`${pattern}/`)) return true;
    if (!pattern.includes('/') && relDir.split('/').includes(pattern)) return true;
  }

  return false;
};

const collectBehavioralDirFiles = (dir: string, relDir: string): string[] => {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.endsWith(TS_SOURCE_EXT) &&
        !entry.name.endsWith(DTS_EXTENSION) &&
        !isTestFileName(entry.name) &&
        !NON_BEHAVIORAL_BASENAMES.has(entry.name),
    )
    .map((entry) => `${relDir}/${entry.name}`)
    .sort();
};

/** Audits active behavioral source directories to ensure none are omitted from `coverage.includes`. */
export const auditCoverageScope = (options: CoverageScopeAuditOptions): CoverageScopeAuditResult => {
  const rootDir = path.resolve(options.rootDir);
  const skipDirs = new Set([...(options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs), '__tests__', 'tests']);
  const normIncludes = options.includes.map(normalizeGlob);
  const normExcludes = (options.excludes ?? []).map(normalizeGlob);
  const documented = options.documentedExclusions ?? [];

  const dirs = findSourceDirectories(rootDir, options.sourceRoots, skipDirs, new Set()).sort((a, b) =>
    a.relDir.localeCompare(b.relDir),
  );
  const checkedDirs: string[] = [];
  const coveredDirs: string[] = [];
  const excludedDirs: string[] = [];
  const omittedDirs: string[] = [];
  const violations: string[] = [];

  for (const { dir, relDir } of dirs) {
    if (isNonBehavioralDir(relDir)) continue;

    const behavioralFiles = collectBehavioralDirFiles(dir, relDir);
    if (behavioralFiles.length === 0) continue;

    if (isDocumentedExclusion(relDir, documented)) {
      excludedDirs.push(relDir);
      continue;
    }

    checkedDirs.push(relDir);
    const allCovered =
      normIncludes.length > 0 &&
      behavioralFiles.every((relFile) => matchesGlobPatterns(relFile, normIncludes, normExcludes));

    if (allCovered) {
      coveredDirs.push(relDir);
      continue;
    }

    omittedDirs.push(relDir);
    violations.push(`${relDir}: directory omitted from coverage.includes (RFC-001-COVERAGE-SCOPE-COMPLETENESS)`);
  }

  return {
    ok: violations.length === 0,
    checkedDirs,
    coveredDirs,
    excludedDirs,
    omittedDirs,
    violations,
  };
};
