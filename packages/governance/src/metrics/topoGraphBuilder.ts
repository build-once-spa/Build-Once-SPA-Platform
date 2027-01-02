import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { findNearestPackageMeta, resolveTopoImportSpecifier, type PackageManifestMeta } from './topoPackageMeta.ts';
import type { ExtractedTopoGraphs } from './types.ts';

const BARREL_NAMES = new Set(['index.ts', 'index.mts']);

const collectFiles = (dir: string, rootDir: string, skipDirs: ReadonlySet<string>, includeTests: boolean, out: string[]): void => {
  if (!fs.existsSync(dir)) return;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!includeTests && entry.name === '__tests__') continue;
      collectFiles(full, rootDir, skipDirs, includeTests, out);
    } else if ((entry.name.endsWith('.ts') || entry.name.endsWith('.mts')) && !entry.name.endsWith(DTS_EXTENSION)) {
      if (!includeTests && isTestFileName(entry.name)) continue;
      out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
};

/** Extracts runtime/full module graphs, undeclared internal barrels, and phantom-edge counts. */
export const extractModuleTopoGraphs = (
  ts: typeof TsModule,
  rootDir: string,
  targetSubdir = 'packages',
  skipDirs: readonly string[] = DEFAULT_LINT_CONFIG.skipDirs,
  includeTests = false,
): ExtractedTopoGraphs => {
  const resolvedRoot = path.resolve(rootDir);
  const scanRoot = path.resolve(resolvedRoot, targetSubdir);
  const nodes: string[] = [];
  collectFiles(scanRoot, resolvedRoot, new Set(skipDirs), includeTests, nodes);

  const knownSet = new Set(nodes);
  const pkgCache = new Map<string, PackageManifestMeta | null>();
  const undeclaredBarrels: string[] = [];

  for (const rel of nodes) {
    const abs = path.join(resolvedRoot, rel);
    const meta = findNearestPackageMeta(abs, resolvedRoot, pkgCache);
    if (BARREL_NAMES.has(path.basename(rel)) && meta) {
      const pkgRel = path.relative(meta.pkgRoot, abs).replace(/\\/g, '/');
      if (!meta.declaredTargets.has(pkgRel)) undeclaredBarrels.push(rel);
    }
  }

  const undeclaredSet = new Set(undeclaredBarrels);
  const barrelReexportCount = new Map<string, number>();
  const runtimeAdj = new Map<string, string[]>();
  const fullAdj = new Map<string, string[]>();

  const parsedFiles = nodes.map((rel) => {
    const abs = path.join(resolvedRoot, rel);
    const sf = ts.createSourceFile(abs, fs.readFileSync(abs, 'utf8'), ts.ScriptTarget.Latest, true);
    if (undeclaredSet.has(rel)) {
      const reexports = sf.statements.filter((st) => ts.isExportDeclaration(st) && Boolean(st.moduleSpecifier)).length;
      barrelReexportCount.set(rel, reexports);
    }
    return { rel, abs, sf };
  });

  let barrelImportCount = 0;
  let phantomEdgeCount = 0;

  for (const { rel, abs, sf } of parsedFiles) {
    const meta = findNearestPackageMeta(abs, resolvedRoot, pkgCache);
    const runtimeDeps = new Set<string>();
    const fullDeps = new Set<string>();

    for (const st of sf.statements) {
      if ((!ts.isImportDeclaration(st) && !ts.isExportDeclaration(st)) || !st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      const target = resolveTopoImportSpecifier(rel, st.moduleSpecifier.text, resolvedRoot, knownSet, meta);
      if (!target || target === rel) continue;

      const isTypeOnly = ts.isImportDeclaration(st) ? Boolean(st.importClause?.isTypeOnly) : Boolean(st.isTypeOnly);
      fullDeps.add(target);
      if (!isTypeOnly) runtimeDeps.add(target);

      if (undeclaredSet.has(target)) {
        barrelImportCount += 1;
        phantomEdgeCount += Math.max(0, (barrelReexportCount.get(target) ?? 0) - 1);
      }
    }

    runtimeAdj.set(rel, [...runtimeDeps].sort());
    fullAdj.set(rel, [...fullDeps].sort());
  }

  return {
    nodes: [...nodes].sort(),
    runtimeAdj,
    fullAdj,
    undeclaredBarrels: undeclaredBarrels.sort(),
    barrelImportCount,
    phantomEdgeCount,
  };
};
