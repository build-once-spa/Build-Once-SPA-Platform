import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintSpaSrcTopologyConfig } from '#config/types/structurePolicy.ts';
import { isAllowedLintFile } from './lintPathUtils.ts';
import { checkSpaImportBoundaries } from './v250/spaTopologyImports.ts';

/** Options controlling global repo paths exempted from SPA topology checks. */
export interface SpaTopologyCheckOptions {
  readonly skipDirs?: ReadonlySet<string>;
  readonly allowedFiles?: ReadonlySet<string>;
  readonly allowedDirs?: ReadonlySet<string>;
}

const TOPOLOGY_RULE = 'RFC-001-SPA-SRC-TOPOLOGY';
const REQUIRED_ROOT_FILES: readonly string[] = ['index.ts', 'main.ts'];

const normalizeRel = (rel: string): string => {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
};

const isUnderAllowedDir = (rel: string, allowedDirs: ReadonlySet<string>): boolean => {
  return [...allowedDirs].some((dir) => rel === dir || rel.startsWith(`${dir}/`));
};

const checkRootLayout = (
  rootDir: string,
  rootRel: string,
  config: ResolvedLintSpaSrcTopologyConfig,
  skipDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
  hits: string[],
): void => {
  const rootAbs = path.join(rootDir, rootRel);
  if (!fs.existsSync(rootAbs) || !fs.statSync(rootAbs).isDirectory()) return;
  const allowedDirNames = new Set(config.allowedRootDirs.map(normalizeRel));
  const allowedFileNames = new Set(config.allowedRootFiles.map(normalizeRel));
  const entries = fs.readdirSync(rootAbs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (entry.name.startsWith('.') || skipDirs.has(entry.name)) continue;
    const rel = `${rootRel}/${entry.name}`;
    if (isUnderAllowedDir(rel, allowedDirs)) continue;

    if (entry.isDirectory()) {
      if (!allowedDirNames.has(entry.name)) {
        hits.push(`${rel}:1: unknown top-level directory "${entry.name}" in SPA src root (${TOPOLOGY_RULE})`);
      }
      continue;
    }

    if (!entry.isFile() || isAllowedLintFile(rel, allowedFiles)) continue;
    if (!allowedFileNames.has(entry.name)) {
      hits.push(`${rel}:1: root file "${entry.name}" is outside the SPA src root file allowlist (${TOPOLOGY_RULE})`);
    }
  }

  for (const required of REQUIRED_ROOT_FILES) {
    const rel = `${rootRel}/${required}`;
    if (!fs.existsSync(path.join(rootAbs, required)) && !isAllowedLintFile(rel, allowedFiles)) {
      hits.push(`${rel}:1: missing required SPA entry file ${required} (${TOPOLOGY_RULE})`);
    }
  }

  for (const layerDir of ['routes', 'features']) {
    if (!allowedDirNames.has(layerDir)) continue;
    const parent = path.join(rootAbs, layerDir);
    if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) continue;

    const kind = layerDir === 'routes' ? 'route' : 'feature';
    const children = fs.readdirSync(parent, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const child of children) {
      if (!child.isDirectory() || child.name.startsWith('.') || child.name.startsWith('__') || skipDirs.has(child.name)) continue;
      const dirRel = `${rootRel}/${layerDir}/${child.name}`;
      const barrelRel = `${dirRel}/index.ts`;
      if (isUnderAllowedDir(dirRel, allowedDirs) || isAllowedLintFile(barrelRel, allowedFiles)) continue;
      if (!fs.existsSync(path.join(parent, child.name, 'index.ts'))) {
        hits.push(`${barrelRel}:1: missing ${kind} barrel index.ts (${TOPOLOGY_RULE})`);
      }
    }
  }
};

/** Enforces canonical feature-first SPA `src/` layout, required entry files, route/feature barrels, and import boundaries. */
export const checkSpaSrcTopology = (
  ts: typeof TsModule,
  rootDir: string,
  policy: ResolvedLintSpaSrcTopologyConfig,
  options: SpaTopologyCheckOptions = {},
): string[] => {
  if (policy.mode === INVARIANT_RATCHET_MODE.OFF) return [];
  const skipDirs = options.skipDirs ?? new Set<string>();
  const allowedFiles = options.allowedFiles ?? new Set<string>();
  const allowedDirs = new Set([...(options.allowedDirs ?? [])].map(normalizeRel));
  const roots = [...new Set(policy.roots.map(normalizeRel).filter((root) => root.length > 0))];
  const hits: string[] = [];

  for (const rootRel of roots) {
    const rootAbs = path.join(rootDir, rootRel);
    if (!fs.existsSync(rootAbs) || !fs.statSync(rootAbs).isDirectory()) continue;
    checkRootLayout(rootDir, rootRel, policy, skipDirs, allowedFiles, allowedDirs, hits);
    hits.push(...checkSpaImportBoundaries(ts, rootDir, rootRel, {
      skipDirs,
      allowedFiles,
      allowedDirs,
    }));
  }
  return hits.sort();
};
