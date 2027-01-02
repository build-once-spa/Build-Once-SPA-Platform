import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedLintDependencyDepthConfig } from '#config/types/dependencyDepthPolicy.ts';

/** Raw workspace package manifest node discovered under `packagesDir`. */
export interface RawWorkspacePackageNode {
  readonly name: string;
  readonly dir: string;
  readonly rawDeps: readonly string[];
}

/** Discovers workspace package manifests under `<rootDir>/<packagesDir>/*` matching optional `scope`. */
export const readWorkspacePackageNodes = (
  rootDir: string,
  policy: ResolvedLintDependencyDepthConfig,
): RawWorkspacePackageNode[] => {
  const pkgsRoot = path.resolve(rootDir, policy.packagesDir);
  if (!fs.existsSync(pkgsRoot) || !fs.statSync(pkgsRoot).isDirectory()) return [];

  const scopePrefix = policy.scope
    ? (policy.scope.endsWith('/') ? policy.scope : `${policy.scope}/`)
    : undefined;
  const nodes: RawWorkspacePackageNode[] = [];

  for (const entry of fs.readdirSync(pkgsRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const pkgPath = path.join(pkgsRoot, entry.name, PACKAGE_MANIFEST_FILENAME);
    if (!fs.existsSync(pkgPath)) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    } catch {
      continue;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) continue;

    const name = Reflect.get(parsed, 'name');
    if (typeof name !== 'string' || name.length === 0) continue;
    if (scopePrefix && !name.startsWith(scopePrefix)) continue;

    const rawDeps = new Set<string>();
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies'] as const) {
      const bag = Reflect.get(parsed, field);
      if (typeof bag === 'object' && bag !== null && !Array.isArray(bag)) {
        for (const dep of Object.keys(bag)) rawDeps.add(dep);
      }
    }
    nodes.push({
      name,
      dir: path.relative(rootDir, path.join(pkgsRoot, entry.name)).replace(/\\/g, '/'),
      rawDeps: [...rawDeps],
    });
  }

  return nodes;
};

/** Extracts deterministic canonical dependency cycles across unresolved package nodes. */
export const findDependencyCycles = (
  depsByPkg: ReadonlyMap<string, readonly string[]>,
  unresolved: ReadonlySet<string>,
): string[] => {
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const cycles = new Set<string>();

  const dfs = (node: string): void => {
    state.set(node, 1);
    stack.push(node);

    for (const dep of depsByPkg.get(node) ?? []) {
      if (!unresolved.has(dep)) continue;

      if (state.get(dep) === 1) {
        const ring = stack.slice(stack.indexOf(dep));
        const minIdx = ring.reduce((best, val, idx) => (val < (ring[best] ?? val) ? idx : best), 0);
        const canonical = [...ring.slice(minIdx), ...ring.slice(0, minIdx)];
        cycles.add([...canonical, canonical[0] ?? dep].join(' -> '));
      } else if (!state.has(dep)) {
        dfs(dep);
      }
    }

    stack.pop();
    state.set(node, 2);
  };

  for (const name of [...unresolved].sort()) {
    if (!state.has(name)) dfs(name);
  }
  return [...cycles].sort();
};

/** Computes the longest ordered non-excluded dependency chain across topological waves. */
export const computeCriticalPath = (
  waves: readonly (readonly string[])[],
  depsByPkg: ReadonlyMap<string, readonly string[]>,
  excludedSet: ReadonlySet<string>,
): string[] => {
  const chains = new Map<string, string[]>();
  let bestPath: string[] = [];

  for (const wave of waves) {
    for (const name of wave) {
      if (excludedSet.has(name)) continue;

      let prefix: string[] = [];
      for (const dep of depsByPkg.get(name) ?? []) {
        if (excludedSet.has(dep)) continue;
        const candidate = chains.get(dep);
        if (candidate && (candidate.length > prefix.length || (candidate.length === prefix.length && candidate.join() < prefix.join()))) {
          prefix = candidate;
        }
      }

      const next = [...prefix, name];
      chains.set(name, next);
      if (next.length > bestPath.length || (next.length === bestPath.length && next.join() < bestPath.join())) {
        bestPath = next;
      }
    }
  }

  return bestPath;
};
