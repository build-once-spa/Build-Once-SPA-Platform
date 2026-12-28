import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { buildWorkspacePackageMap } from '#lint/encapsulation/specifierResolver.ts';
import { toObjectMap } from '#lint/encapsulation/specifierHelpers.ts';
import { checkDependencyGravity } from './dependencyGravityCheck.ts';
import { checkDisconnectedIslands } from './disconnectedIslandCheck.ts';
import { checkLifecycleBoundaries } from './lifecycleEnvCheck.ts';
import type { PlacementCheckResult, PlacementPackageContext } from './types.ts';

const computeWaveDepths = (names: readonly string[], depsByPkg: ReadonlyMap<string, readonly string[]>): ReadonlyMap<string, number> => {
  const inDegree = new Map<string, number>(names.map((n) => [n, (depsByPkg.get(n) ?? []).length]));
  const dependents = new Map<string, string[]>();
  for (const name of names) for (const dep of depsByPkg.get(name) ?? []) dependents.set(dep, [...(dependents.get(dep) ?? []), name]);
  const depths = new Map<string, number>();
  let wave = names.filter((n) => (inDegree.get(n) ?? 0) === 0).sort();

  for (let level = 1; wave.length > 0; level += 1) {
    const next: string[] = [];
    for (const name of wave) {
      depths.set(name, level);
      for (const c of dependents.get(name) ?? []) {
        const rem = (inDegree.get(c) ?? 1) - 1;
        inDegree.set(c, rem);
        if (rem === 0) next.push(c);
      }
    }
    wave = next.sort();
  }
  return depths;
};

/** Discovers workspace packages, topological wave depths, and resolved lifecycle/environment metadata. */
export const discoverPlacementPackages = (rootDir: string, policy: ResolvedLintPlacementConfig): readonly PlacementPackageContext[] => {
  const resolvedRoot = path.resolve(rootDir);
  const pkgMap = buildWorkspacePackageMap(resolvedRoot);
  const entries = pkgMap.size > 0 ? [...pkgMap.values()] : [{ name: path.basename(resolvedRoot) || 'root', pkgDir: resolvedRoot, pkgMap: new Map<string, unknown>() }];
  const known = new Set(entries.map((e) => e.name));
  const depsByPkg = new Map<string, string[]>();

  for (const entry of entries) {
    const deps = new Set<string>();
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies'] as const) {
      const bag = toObjectMap(entry.pkgMap.get(field));
      if (bag) for (const dep of bag.keys()) if (dep !== entry.name && known.has(dep)) deps.add(dep);
    }
    depsByPkg.set(entry.name, [...deps].sort());
  }

  const depths = computeWaveDepths([...known], depsByPkg);
  return entries.map((entry) => {
    const rawRel = path.relative(resolvedRoot, entry.pkgDir).replace(/\\/g, '/');
    const relDir = rawRel.length === 0 ? '.' : rawRel;
    const ov = policy.packages[entry.name] ?? policy.packages[relDir];
    const lifecycle = ov?.lifecycle ?? policy.lifecycle;
    const environment = ov?.environment ?? policy.environment;
    return { name: entry.name, dir: path.resolve(entry.pkgDir), relDir, depth: depths.get(entry.name) ?? 0, dependencies: depsByPkg.get(entry.name) ?? [], ...(lifecycle !== undefined ? { lifecycle } : {}), ...(environment !== undefined ? { environment } : {}) };
  }).sort((a, b) => a.relDir.localeCompare(b.relDir));
};

/** Resolves the deepest owning package context for an absolute TypeScript source file. */
export const findOwningPlacementPackage = (absFile: string, packages: readonly PlacementPackageContext[]): PlacementPackageContext | undefined => {
  const resolvedFile = path.resolve(absFile);
  return packages.reduce<PlacementPackageContext | undefined>((best, pkg) =>
    (resolvedFile === pkg.dir || resolvedFile.startsWith(`${pkg.dir}${path.sep}`)) && (!best || pkg.dir.length > best.dir.length) ? pkg : best, undefined);
};

/** Returns true when a package-relative path falls under an exempt subdirectory. */
export const isExemptPlacementPath = (pkgRelPath: string, exemptSubdirs: readonly string[]): boolean => {
  const norm = pkgRelPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const top = /^src\/([^/]+)\//.exec(norm)?.[1];
  return exemptSubdirs.some((raw) => { const c = raw.replace(/\\/g, '/').replace(/^\/+|\/+$/g, ''); return c === top || c === `src/${top ?? ''}` || norm.startsWith(`${c}/`); });
};

/** Runs all enabled deterministic placement checks (`lifecycle`, `islands`, `gravity`) under `lint.placement`. */
export const runPlacementChecks = (ts: typeof TsModule, rootDir: string, allTsFiles: readonly string[], policy: ResolvedLintPlacementConfig): PlacementCheckResult => {
  if (policy.mode === 'off') return { warnings: [], violations: [] };
  const packages = discoverPlacementPackages(rootDir, policy);
  const results = [checkLifecycleBoundaries(ts, rootDir, allTsFiles, policy, packages), checkDisconnectedIslands(ts, rootDir, allTsFiles, policy, packages), checkDependencyGravity(ts, rootDir, allTsFiles, policy, packages)];
  return { warnings: results.flatMap((r) => r.warnings), violations: results.flatMap((r) => r.violations) };
};
