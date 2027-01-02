import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { toObjectMap } from '#lint/encapsulation/specifierHelpers.ts';
import { buildWorkspacePackageMap, type WorkspacePackageEntry } from '#lint/encapsulation/specifierResolver.ts';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { readGitBaselineManifest, type WorkspaceExportsBaselineManifest } from './baselineManifest.ts';
import {
  collectDeclaredDependencyRanges,
  collectModuleSpecifiers,
  matchesExportsMap,
  parsePackageSpecifier,
} from './exportsCheckHelpers.ts';
import { satisfiesSemverRange } from './semverRange.ts';

/** Frozen violation categories emitted by the workspace subpath-exports validator. */
export const WORKSPACE_EXPORTS_VIOLATION_KIND = Object.freeze({
  MISSING_EXPORTS_MAP: 'missing-exports-map',
  MISSING_SUBPATH_EXPORT: 'missing-subpath-export',
  STALE_DEPENDENCY_RANGE: 'stale-dependency-range',
} as const);

/** Closed union of workspace subpath-exports violation kinds. */
export type WorkspaceExportsViolationKind =
  (typeof WORKSPACE_EXPORTS_VIOLATION_KIND)[keyof typeof WORKSPACE_EXPORTS_VIOLATION_KIND];

/** Type guard for `WorkspaceExportsViolationKind`. */
export const isWorkspaceExportsViolationKind = (value: unknown): value is WorkspaceExportsViolationKind =>
  typeof value === 'string' && Object.values(WORKSPACE_EXPORTS_VIOLATION_KIND).some((v) => v === value);

/** Options for `checkWorkspaceSubpathExports`. */
export interface WorkspaceSubpathExportsOptions {
  readonly skipDirs?: ReadonlySet<string>;
  readonly baseRef?: string;
  readonly baselineByPkgName?: ReadonlyMap<string, WorkspaceExportsBaselineManifest>;
}

/** Result returned by `checkWorkspaceSubpathExports`. */
export interface WorkspaceSubpathExportsReport {
  readonly packagesChecked: number;
  readonly importsChecked: number;
  readonly violations: readonly string[];
}

const getBaseline = (pkg: WorkspacePackageEntry, rootDir: string, options: WorkspaceSubpathExportsOptions): WorkspaceExportsBaselineManifest | null => {
  const injected = options.baselineByPkgName?.get(pkg.name);
  if (injected) return injected;
  if (!options.baseRef) return null;
  return readGitBaselineManifest(rootDir, options.baseRef, path.relative(rootDir, path.join(pkg.pkgDir, PACKAGE_MANIFEST_FILENAME)).replace(/\\/g, '/'));
};

const validateConsumerImports = (
  ts: typeof TsModule,
  rootDir: string,
  consumer: WorkspacePackageEntry,
  workspacePkgs: ReadonlyMap<string, WorkspacePackageEntry>,
  skipDirs: ReadonlySet<string>,
  violations: string[],
): { readonly importsChecked: number; readonly importedSubpathsByTarget: ReadonlyMap<string, ReadonlySet<string>> } => {
  let importsChecked = 0;
  const importedSubpathsByTarget = new Map<string, Set<string>>();

  for (const filePath of collectTsFiles(consumer.pkgDir, skipDirs)) {
    const relFile = path.relative(rootDir, filePath).replace(/\\/g, '/');
    for (const { specifier, line } of collectModuleSpecifiers(ts, filePath)) {
      const parsed = parsePackageSpecifier(specifier);
      if (!parsed) continue;
      const target = workspacePkgs.get(parsed.pkgName);
      if (!target || target.name === consumer.name) continue;

      importsChecked += 1;
      const used = importedSubpathsByTarget.get(target.name) ?? new Set<string>();
      used.add(parsed.subpath);
      importedSubpathsByTarget.set(target.name, used);

      const targetRelPkgJson = path.relative(rootDir, path.join(target.pkgDir, PACKAGE_MANIFEST_FILENAME)).replace(/\\/g, '/');
      const expMap = toObjectMap(target.pkgMap.get('exports'));
      if (!expMap) {
        if (parsed.subpath !== '.') {
          violations.push(`${relFile}:${line}: internal workspace subpath import "${specifier}" requires "exports" entry "${parsed.subpath}" in ${targetRelPkgJson} (RFC-001-WORKSPACE-SUBPATH-EXPORTS)`);
        }
        continue;
      }
      if (!matchesExportsMap(expMap, parsed.subpath)) {
        violations.push(`${relFile}:${line}: internal workspace import "${specifier}" does not resolve in ${targetRelPkgJson} "exports" (missing "${parsed.subpath}") (RFC-001-WORKSPACE-SUBPATH-EXPORTS)`);
      }
    }
  }
  return { importsChecked, importedSubpathsByTarget };
};

/** Validates internal `@scope/<pkg>/<subpath>` imports against workspace `exports` maps and catches stale dependency ranges. */
export const checkWorkspaceSubpathExports = (
  ts: typeof TsModule,
  rootDir: string,
  options: WorkspaceSubpathExportsOptions = {},
): WorkspaceSubpathExportsReport => {
  const resolvedRoot = path.resolve(rootDir);
  const skipDirs = options.skipDirs ?? new Set(DEFAULT_LINT_CONFIG.skipDirs);
  const workspacePkgs = buildWorkspacePackageMap(resolvedRoot);
  const violations: string[] = [];
  let importsChecked = 0;

  for (const consumer of workspacePkgs.values()) {
    const res = validateConsumerImports(ts, resolvedRoot, consumer, workspacePkgs, skipDirs, violations);
    importsChecked += res.importsChecked;

    const consumerRelPkgJson = path.relative(resolvedRoot, path.join(consumer.pkgDir, PACKAGE_MANIFEST_FILENAME)).replace(/\\/g, '/');
    const consumerBaseline = getBaseline(consumer, resolvedRoot, options);

    for (const [depName, declaredRange] of collectDeclaredDependencyRanges(consumer.pkgMap).entries()) {
      const target = workspacePkgs.get(depName);
      if (!target || target.name === consumer.name) continue;

      const targetVersion = target.pkgMap.get('version');
      if (typeof targetVersion === 'string' && !satisfiesSemverRange(targetVersion, declaredRange)) {
        violations.push(`${consumerRelPkgJson}: internal dependency "${depName}" range "${declaredRange}" does not satisfy workspace version "${targetVersion}" (RFC-001-WORKSPACE-SUBPATH-EXPORTS)`);
      }

      const targetBaseline = getBaseline(target, resolvedRoot, options);
      const currentExpMap = toObjectMap(target.pkgMap.get('exports'));
      if (!targetBaseline?.exportsKeys || !currentExpMap) continue;

      const baselineKeys = new Set(targetBaseline.exportsKeys);
      const addedSubpaths = [...currentExpMap.keys()].filter((k) => !baselineKeys.has(k));
      if (addedSubpaths.length === 0) continue;

      const importsAddedSubpath = addedSubpaths.some((sub) => res.importedSubpathsByTarget.get(depName)?.has(sub));
      const baseRange = consumerBaseline?.dependencies?.[depName];
      if ((importsAddedSubpath && baseRange !== undefined && baseRange === declaredRange) || (typeof targetVersion === 'string' && targetBaseline.version === targetVersion)) {
        violations.push(`${consumerRelPkgJson}: "${depName}" added subpath exports (${addedSubpaths.join(', ')}) while internal dependency range "${declaredRange}" remained unbumped (RFC-001-WORKSPACE-SUBPATH-EXPORTS)`);
      }
    }
  }
  return { packagesChecked: workspacePkgs.size, importsChecked, violations };
};
