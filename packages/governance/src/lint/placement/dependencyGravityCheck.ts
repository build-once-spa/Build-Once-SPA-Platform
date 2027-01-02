import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { buildWorkspacePackageMap, resolveImportSpecifier } from '#lint/encapsulation/specifierResolver.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { isLineAllowed } from '#rfc/rfcRuleMatcher.ts';
import { discoverPlacementPackages, findOwningPlacementPackage, isExemptPlacementPath } from './packageDiscovery.ts';
import type { PlacementCheckResult, PlacementPackageContext } from './types.ts';

const RULE_ID = 'RFC-001-DETERMINISTIC-MODULE-PLACEMENT';
const BARREL_FILES = new Set(['index.ts', 'index.mts', 'src/index.ts', 'src/index.mts']);

const collectSpecifiers = (ts: typeof TsModule, sf: TsModule.SourceFile): string[] => {
  const specs: string[] = [];
  const visit = (node: TsModule.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) specs.push(node.moduleSpecifier.text);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && (ts.isStringLiteral(node.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(node.arguments[0]))) specs.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return specs;
};

const collectReachableDeps = (startFile: string, directDeps: ReadonlyMap<string, ReadonlySet<string>>, intraEdges: ReadonlyMap<string, ReadonlySet<string>>): ReadonlySet<string> => {
  const seen = new Set<string>([startFile]);
  const queue = [startFile];
  const deps = new Set<string>();

  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur) continue;
    for (const d of directDeps.get(cur) ?? []) deps.add(d);
    for (const next of intraEdges.get(cur) ?? []) if (!seen.has(next)) {
      seen.add(next);
      queue.push(next);
    }
  }
  return deps;
};

const analyzePackageGravity = (ts: typeof TsModule, resolvedRoot: string, pkg: PlacementPackageContext, pkgFiles: readonly string[], pkgByName: ReadonlyMap<string, PlacementPackageContext>, exemptSubdirs: readonly string[], workspacePkgs: ReturnType<typeof buildWorkspacePackageMap>): string[] => {
  const hasSrcDir = pkgFiles.some((f) => path.relative(pkg.dir, f).replace(/\\/g, '/').startsWith('src/'));
  const scoped = pkgFiles.filter((f) => {
    const r = path.relative(pkg.dir, f).replace(/\\/g, '/');
    return (!hasSrcDir || r.startsWith('src/')) && !BARREL_FILES.has(r);
  }).sort();
  const scopedSet = new Set(scoped);
  const directDeps = new Map<string, Set<string>>();
  const intraEdges = new Map<string, Set<string>>();
  const firstLines = new Map<string, string | undefined>();

  for (const absPath of scoped) {
    const text = fs.readFileSync(absPath, 'utf8');
    firstLines.set(absPath, text.split('\n')[0]);
    const deps = new Set<string>();
    const edges = new Set<string>();

    for (const spec of collectSpecifiers(ts, ts.createSourceFile(absPath, text, ts.ScriptTarget.Latest, true))) {
      const pkgName = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : (spec.split('/')[0] ?? '');
      if (pkgName !== pkg.name && pkgByName.has(pkgName)) deps.add(pkgName);
      else if (spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('#')) {
        const target = resolveImportSpecifier(spec, absPath, resolvedRoot, workspacePkgs);
        if (target && scopedSet.has(path.resolve(target))) edges.add(path.resolve(target));
      }
    }

    directDeps.set(absPath, deps);
    intraEdges.set(absPath, edges);
  }

  return scoped.flatMap((absPath) => {
    if (isExemptPlacementPath(path.relative(pkg.dir, absPath).replace(/\\/g, '/'), exemptSubdirs) || isLineAllowed(RULE_ID, firstLines.get(absPath))) return [];
    const reachable = collectReachableDeps(absPath, directDeps, intraEdges);
    const requiredWave = reachable.size === 0 ? 1 : 1 + Math.max(...[...reachable].map((d) => pkgByName.get(d)?.depth ?? 0));
    if (requiredWave >= pkg.depth) return [];
    const detail = reachable.size === 0 ? '0 internal workspace dependencies (can move to wave 1)' : `only requires wave ${requiredWave} via [${[...reachable].sort().join(', ')}]`;
    return [`${path.relative(resolvedRoot, absPath).replace(/\\/g, '/')}:1: gravity-drop candidate in downstream multi-dependency package "${pkg.name}" (wave ${pkg.depth}, deps=${pkg.dependencies.length}): module has ${detail} (${RULE_ID})`];
  });
};

/** Identifies 0-internal-dep or strictly lower-wave modules inside downstream multi-dependency packages. */
export const checkDependencyGravity = (ts: typeof TsModule, rootDir: string, tsFiles: readonly string[], policy: ResolvedLintPlacementConfig, packages?: readonly PlacementPackageContext[]): PlacementCheckResult => {
  if (policy.mode === 'off' || !policy.checkDependencyGravity) return { warnings: [], violations: [] };
  const resolvedRoot = path.resolve(rootDir);
  const pkgList = packages ?? discoverPlacementPackages(resolvedRoot, policy);
  const pkgByName = new Map(pkgList.map((p) => [p.name, p]));
  const workspacePkgs = buildWorkspacePackageMap(resolvedRoot);
  const filesByPkg = new Map<string, string[]>();

  for (const filePath of tsFiles) {
    const absPath = path.resolve(resolvedRoot, filePath);
    const base = path.basename(absPath);
    if (absPath.endsWith(DTS_EXTENSION) || base.endsWith('.config.ts') || isTestFileName(base) || /(?:^|\/)(?:__tests__|__fixtures__)(?:\/|$)/.test(absPath)) continue;
    const owner = findOwningPlacementPackage(absPath, pkgList);
    if (owner && owner.dependencies.length >= 2 && owner.depth >= 2) filesByPkg.set(owner.dir, [...(filesByPkg.get(owner.dir) ?? []), absPath]);
  }

  const hits = pkgList.flatMap((pkg) => {
    const f = filesByPkg.get(pkg.dir);
    return f?.length ? analyzePackageGravity(ts, resolvedRoot, pkg, f, pkgByName, policy.exemptSubdirs, workspacePkgs) : [];
  });
  return policy.mode === 'warn' ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
