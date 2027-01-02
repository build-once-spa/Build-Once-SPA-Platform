import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import type { RatchetSnapshot } from './ratchet.ts';
import { extractModuleTopoGraphs } from './topoGraphBuilder.ts';
import { summarizeGraphMetrics } from './topoTarjan.ts';

/** Default relative path for the brownfield baseline ratchet snapshot. */
export const RATCHET_BASELINE_REL_PATH = '.build-once/ratchet-baseline.json';

const DEFAULT_HARD_MAX_LOC = 250;
const EXPLICIT_ANY_RE = /\b:\s*any\b|\bas\s+any\b|<any>/;
const TS_SUPPRESS_RE = /@ts-(?:ignore|expect-error|nocheck)\b/;

/** Options for capturing a point-in-time `RatchetSnapshot` from a repository. */
export interface CaptureRatchetSnapshotOptions {
  readonly rootDir: string;
  readonly targetSubdir?: string;
  readonly hardMaxLoc?: number;
  readonly skipDirs?: readonly string[];
}

/** Scans a repository for existing cycles, oversized files, and type suppressions to establish a non-regressing ratchet baseline. */
export const captureRatchetSnapshot = (
  ts: typeof TsModule,
  options: CaptureRatchetSnapshotOptions,
): RatchetSnapshot => {
  const resolvedRoot = path.resolve(options.rootDir);
  const targetSubdir = options.targetSubdir ?? '.';
  const hardMaxLoc = options.hardMaxLoc ?? DEFAULT_HARD_MAX_LOC;
  const skipDirs = options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs;

  const graphs = extractModuleTopoGraphs(ts, resolvedRoot, targetSubdir, skipDirs, false);
  const runtimeMetrics = summarizeGraphMetrics(graphs.nodes, graphs.runtimeAdj);

  const cycles = runtimeMetrics.cycles.map((cycle) => cycle.join(' -> ')).sort();
  const oversizedFiles: string[] = [];
  const typeSuppressions: string[] = [];

  for (const rel of graphs.nodes) {
    if (isTestFileName(path.basename(rel)) || rel.endsWith(DTS_EXTENSION)) continue;
    const absPath = path.join(resolvedRoot, rel);
    const lines = fs.readFileSync(absPath, 'utf8').split('\n');

    if (lines.length > hardMaxLoc) oversizedFiles.push(`${rel}:1`);

    for (let idx = 0; idx < lines.length; idx += 1) {
      const lineText = lines[idx] ?? '';
      if (EXPLICIT_ANY_RE.test(lineText) || TS_SUPPRESS_RE.test(lineText)) {
        typeSuppressions.push(`${rel}:${idx + 1}`);
      }
    }
  }

  return {
    cycles,
    oversizedFiles: oversizedFiles.sort(),
    duplicateDeps: [],
    hotfixCount: 0,
    typeSuppressions: typeSuppressions.sort(),
  };
};

/** Writes a `RatchetSnapshot` JSON file deterministically and returns the written path. */
export const writeRatchetSnapshot = (
  rootDir: string,
  snapshot: RatchetSnapshot,
  relPath: string = RATCHET_BASELINE_REL_PATH,
): string => {
  const absPath = path.resolve(rootDir, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  return absPath;
};
