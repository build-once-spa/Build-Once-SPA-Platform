import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { buildWorkspacePackageMap, resolveImportSpecifier } from '#lint/encapsulation/specifierResolver.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { discoverPlacementPackages, findOwningPlacementPackage, isExemptPlacementPath } from './packageDiscovery.ts';
import type { PlacementCheckResult, PlacementPackageContext } from './types.ts';

const RULE_ID = 'RFC-001-PLACEMENT-COHESION';
const ROOT_BARRELS = new Set(['src/index.ts', 'src/index.mts']);

const classifySrcGroup = (pkgRel: string): { key: string; subdir?: string } | null => {
  if (!pkgRel.startsWith('src/') || ROOT_BARRELS.has(pkgRel)) return null;
  const rest = pkgRel.slice(4);
  const slashIdx = rest.indexOf('/');

  if (slashIdx < 0) return { key: `root:${pkgRel}` };
  const subdir = rest.slice(0, slashIdx);
  return subdir.startsWith('__') ? null : { key: `subdir:${subdir}`, subdir };
};

const analyzePackageIslands = (ts: typeof TsModule, resolvedRoot: string, pkg: PlacementPackageContext, pkgFiles: readonly string[], exemptSubdirs: readonly string[], workspacePkgs: ReturnType<typeof buildWorkspacePackageMap>): string[] => {
  const fileGroup = new Map<string, string>();
  const subdirKeys = new Map<string, string>();
  const edgeCounts = new Map<string, number>();

  for (const absPath of pkgFiles) {
    const pkgRel = path.relative(pkg.dir, absPath).replace(/\\/g, '/');
    const grp = isExemptPlacementPath(pkgRel, exemptSubdirs) ? null : classifySrcGroup(pkgRel);
    if (!grp) continue;

    fileGroup.set(absPath, grp.key);
    edgeCounts.set(grp.key, 0);
    if (grp.subdir) subdirKeys.set(grp.key, grp.subdir);
  }
  if (edgeCounts.size < 2) return [];

  for (const [absPath, srcKey] of fileGroup) {
    const sf = ts.createSourceFile(absPath, fs.readFileSync(absPath, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const stmt of sf.statements) {
      if ((!ts.isImportDeclaration(stmt) && !ts.isExportDeclaration(stmt)) || !stmt.moduleSpecifier || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
      const target = resolveImportSpecifier(stmt.moduleSpecifier.text, absPath, resolvedRoot, workspacePkgs);
      const dstKey = target ? fileGroup.get(path.resolve(target)) : undefined;
      if (!dstKey || dstKey === srcKey) continue;
      edgeCounts.set(srcKey, (edgeCounts.get(srcKey) ?? 0) + 1);
      edgeCounts.set(dstKey, (edgeCounts.get(dstKey) ?? 0) + 1);
    }
  }

  const pkgPrefix = pkg.relDir === '.' ? '' : `${pkg.relDir}/`;
  return [...subdirKeys.entries()].sort((a, b) => a[1].localeCompare(b[1])).filter(([k]) => (edgeCounts.get(k) ?? 0) === 0).map(
    ([, subdir]) => `${pkgPrefix}src/${subdir}:1: top-level cluster "src/${subdir}/" has 0 intra-package edges to sibling modules (excluding root index.ts); move to dedicated package or exempt (${RULE_ID})`,
  );
};

/** Flags top-level `src/<subdir>/` clusters with 0 intra-package edges to sibling modules (excluding root `index.ts`). */
export const checkDisconnectedIslands = (ts: typeof TsModule, rootDir: string, tsFiles: readonly string[], policy: ResolvedLintPlacementConfig, packages?: readonly PlacementPackageContext[]): PlacementCheckResult => {
  if (policy.mode === 'off' || !policy.checkDisconnectedIslands) return { warnings: [], violations: [] };
  const resolvedRoot = path.resolve(rootDir);
  const pkgList = packages ?? discoverPlacementPackages(resolvedRoot, policy);
  const multiSet = new Set(policy.multiUtilityPackages);
  const workspacePkgs = buildWorkspacePackageMap(resolvedRoot);
  const filesByPkg = new Map<string, string[]>();

  for (const filePath of tsFiles) {
    const absPath = path.resolve(resolvedRoot, filePath);
    if (absPath.endsWith(DTS_EXTENSION) || isTestFileName(path.basename(absPath)) || /(?:^|\/)(?:__tests__|__fixtures__)(?:\/|$)/.test(absPath)) continue;
    const owner = findOwningPlacementPackage(absPath, pkgList);
    if (owner && !multiSet.has(owner.name) && !multiSet.has(owner.relDir)) filesByPkg.set(owner.dir, [...(filesByPkg.get(owner.dir) ?? []), absPath]);
  }

  const hits = pkgList.flatMap((pkg) => {
    const pkgFiles = filesByPkg.get(pkg.dir);
    return pkgFiles?.length ? analyzePackageIslands(ts, resolvedRoot, pkg, pkgFiles, policy.exemptSubdirs, workspacePkgs) : [];
  });
  return policy.mode === 'warn' ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
