import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { extractModuleTopoGraphs } from '#metrics/topoGraphBuilder.ts';
import { summarizeGraphMetrics } from '#metrics/topoTarjan.ts';
import type {
  ArchitectureGateOptions,
  ArchitectureGateReport,
  LoggedArchitectureWaiver,
} from './types.ts';

const ARCH_GATE_SCHEMA_VERSION = '1.0' as const;

/** Centralized default thresholds for architecture boundary gate checks. */
export const ARCHITECTURE_GATE_DEFAULTS = /*#__PURE__*/ Object.freeze({
  TARGET_SUBDIR: 'packages',
  HARD_MAX_LOC: 250,
  GRAVITY_WARN_LOC: 150,
  ORPHAN_FAN_IN_THRESHOLD: 3,
} as const);

const countLines = (absPath: string): number => {
  return fs.readFileSync(absPath, 'utf8').split('\n').length;
};

/** Evaluates architecture boundary invariants: zero cycles, <=250 LOC unless waived, no high-fan-in orphans. */
export const runArchitectureGate = (
  ts: typeof TsModule,
  options: ArchitectureGateOptions,
): ArchitectureGateReport => {
  const rootDir = path.resolve(options.rootDir);
  const subdir = options.targetSubdir ?? ARCHITECTURE_GATE_DEFAULTS.TARGET_SUBDIR;
  const hardMaxLoc = options.hardMaxLoc ?? ARCHITECTURE_GATE_DEFAULTS.HARD_MAX_LOC;
  const gravityWarnLoc = options.gravityWarnLoc ?? ARCHITECTURE_GATE_DEFAULTS.GRAVITY_WARN_LOC;
  const orphanFanInThreshold = options.orphanFanInThreshold ?? ARCHITECTURE_GATE_DEFAULTS.ORPHAN_FAN_IN_THRESHOLD;
  const waiversByFile = new Map((options.waivers ?? []).map((w) => [w.file.replace(/\\/g, '/'), w]));

  const graphs = extractModuleTopoGraphs(ts, rootDir, subdir, DEFAULT_LINT_CONFIG.skipDirs, false);
  const runtimeMetrics = summarizeGraphMetrics(graphs.nodes, graphs.runtimeAdj);

  const fanIn = new Map<string, number>(graphs.nodes.map((n) => [n, 0]));
  for (const deps of graphs.fullAdj.values()) {
    for (const dep of deps) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
  }

  const violations: string[] = [];
  const warnings: string[] = [];
  const oversizedFiles: string[] = [];
  const orphanFiles: string[] = [];
  const loggedWaivers: LoggedArchitectureWaiver[] = [];

  for (const cycle of runtimeMetrics.cycles) {
    violations.push(`cycle: runtime import cycle detected: ${cycle.join(' -> ')}`);
  }

  for (const rel of graphs.nodes) {
    if (isTestFileName(path.basename(rel)) || rel.endsWith(DTS_EXTENSION)) continue;
    const abs = path.join(rootDir, rel);
    const loc = countLines(abs);
    const inDeg = fanIn.get(rel) ?? 0;

    if (loc > hardMaxLoc) {
      oversizedFiles.push(rel);
      const waiver = waiversByFile.get(rel);
      if (waiver && waiver.ticket.trim().length > 0) {
        loggedWaivers.push({
          file: rel,
          ticket: waiver.ticket,
          owner: waiver.owner,
          active: true,
        });
      } else {
        violations.push(`${rel}:1: file has ${loc} LOC (exceeds ${hardMaxLoc} LOC ceiling without waiver)`);
      }
    } else if (loc >= gravityWarnLoc && inDeg >= orphanFanInThreshold) {
      const owners = options.fileOwners?.[rel];
      if (!owners || owners.length <= 1) {
        warnings.push(`${rel}:1: high-gravity single-owner file (${loc} LOC, fanIn=${inDeg})`);
      }
    }

    const outDeg = graphs.fullAdj.get(rel)?.length ?? 0;
    const isRootEntry = path.basename(rel) === 'index.ts';
    if (!isRootEntry && inDeg >= orphanFanInThreshold && outDeg === 0 && loc > hardMaxLoc) {
      orphanFiles.push(rel);
    }
  }

  const ok = violations.length === 0;
  return {
    schemaVersion: ARCH_GATE_SCHEMA_VERSION,
    ok,
    exitCode: ok ? 0 : 1,
    cycleCount: runtimeMetrics.sccCount,
    oversizedFiles,
    orphanFiles,
    loggedWaivers,
    violations,
    warnings,
  };
};
