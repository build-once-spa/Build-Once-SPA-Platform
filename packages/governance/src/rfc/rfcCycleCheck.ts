import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { TS_SOURCE_EXT } from '#lint/lintPathUtils.ts';
import { DEFAULT_LINT_CONFIG } from '../config/defaults/lintDefaults.ts';
import {
  detectWorkspacePackageCycles,
  findCyclesInGraph,
  type DependencyCycleFinding,
} from './rfcCycleGraph.ts';

export type { DependencyCycleFinding };

const collectTsModules = (
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  dir = rootDir,
  out: string[] = [],
): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTsModules(rootDir, skipDirs, full, out);
    else if (entry.name.endsWith(TS_SOURCE_EXT) && !entry.name.endsWith(DTS_EXTENSION)) {
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      if (!rel.includes('__tests__') && !rel.startsWith('tests/')) out.push(rel);
    }
  }

  return out;
};

const resolveRelativeTarget = (fromRel: string, spec: string, knownSet: ReadonlySet<string>): string | null => {
  const baseDir = path.posix.dirname(fromRel);
  const raw = path.posix.normalize(path.posix.join(baseDir, spec));
  const stripped = raw.replace(/\.(?:[cm]?js|ts)$/, '');
  const candidates = [raw, `${stripped}.ts`, `${stripped}/index.ts`];

  return candidates.find((c) => knownSet.has(c)) ?? null;
};

const detectModuleImportCycles = (rootDir: string, skipDirs: ReadonlySet<string>): DependencyCycleFinding[] => {
  const files = collectTsModules(rootDir, skipDirs);
  const knownSet = new Set(files);
  const adj = new Map<string, string[]>();
  const importRe = /(?:import|export)\s+(?!type\b)[\s\S]*?\bfrom\s+['"](\.[^'"]+)['"]/g;

  for (const rel of files) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    const deps: string[] = [];
    importRe.lastIndex = 0;

    let match: RegExpExecArray | null = importRe.exec(content);
    while (match) {
      const target = match[1] ? resolveRelativeTarget(rel, match[1], knownSet) : null;
      if (target && target !== rel) deps.push(target);
      match = importRe.exec(content);
    }

    adj.set(rel, [...new Set(deps)]);
  }

  return findCyclesInGraph(adj).map((cycle) => ({
    scope: 'module-import',
    file: cycle[0] ?? '',
    cycle,
  }));
};

/** Detects circular dependencies across both `packages/*` manifests and runtime TypeScript module imports. */
export const detectDependencyCycles = (
  rootDir: string,
  skipDirs: readonly string[] = DEFAULT_LINT_CONFIG.skipDirs,
): DependencyCycleFinding[] => {
  const skipSet = new Set(skipDirs);

  return [
    ...detectWorkspacePackageCycles(rootDir),
    ...detectModuleImportCycles(rootDir, skipSet),
  ];
};
