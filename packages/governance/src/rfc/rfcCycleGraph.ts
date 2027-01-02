import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';

/** Circular dependency cycle detected across workspace packages or relative TS modules. */
export interface DependencyCycleFinding {
  readonly scope: 'workspace-package' | 'module-import';
  readonly file: string;
  readonly cycle: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Finds unique elementary cycles in a directed adjacency graph. */
export const findCyclesInGraph = (adjacency: ReadonlyMap<string, readonly string[]>): string[][] => {
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const seenKeys = new Set<string>();

  const dfs = (node: string): void => {
    state.set(node, 1);
    stack.push(node);

    for (const next of adjacency.get(node) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        const startIdx = stack.indexOf(next);
        const rawCycle = [...stack.slice(startIdx), next];
        const key = rawCycle.slice(0, -1).slice().sort().join('|');
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          cycles.push(rawCycle);
        }
      } else if (nextState === 0 && adjacency.has(next)) {
        dfs(next);
      }
    }

    stack.pop();
    state.set(node, 2);
  };

  for (const node of [...adjacency.keys()].sort()) {
    if ((state.get(node) ?? 0) === 0) dfs(node);
  }

  return cycles;
};

/** Detects circular dependencies among workspace `packages/*` manifests. */
export const detectWorkspacePackageCycles = (rootDir: string): DependencyCycleFinding[] => {
  const packagesDir = path.join(rootDir, 'packages');
  if (!fs.existsSync(packagesDir)) return [];

  const manifests = new Map<string, { relFile: string; deps: string[] }>();
  for (const entry of fs.readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;

    const pkgFile = path.join(packagesDir, entry.name, PACKAGE_MANIFEST_FILENAME);
    if (!fs.existsSync(pkgFile)) continue;

    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
      if (!isRecord(parsed) || typeof parsed['name'] !== 'string' || !parsed['name']) continue;

      const rawDeps = isRecord(parsed['dependencies']) ? parsed['dependencies'] : {};
      const rawPeerDeps = isRecord(parsed['peerDependencies']) ? parsed['peerDependencies'] : {};
      const deps = [...Object.keys(rawDeps), ...Object.keys(rawPeerDeps)];

      manifests.set(parsed['name'], {
        relFile: path.relative(rootDir, pkgFile).replace(/\\/g, '/'),
        deps,
      });
    } catch (err) {
      // Malformed non-workspace package.json files are skipped by cycle checks.
      void err;
    }
  }

  const adj = new Map<string, string[]>();
  for (const [name, info] of manifests) {
    adj.set(name, info.deps.filter((d) => manifests.has(d)));
  }

  return findCyclesInGraph(adj).map((cycle) => ({
    scope: 'workspace-package',
    file: manifests.get(cycle[0] ?? '')?.relFile ?? 'packages',
    cycle,
  }));
};
