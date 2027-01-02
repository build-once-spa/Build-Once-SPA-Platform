import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { runArchitectureGate } from '#gates/architectureGate.ts';
import { evaluateChangedLinesTypeGate } from '#gates/changedLinesTypeGate.ts';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { classifyArchitectureLayers } from '#metrics/layerClassifier.ts';
import { evaluateInvariantRatchet, type RatchetSnapshot } from '#metrics/ratchet.ts';
import { analyzeRepoTopology } from '#metrics/topoAnalyzer.ts';
import { CLI_DEFAULTS } from '../core/cliDefaults.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const readSnapshotJson = (filePath: string): RatchetSnapshot => {
  const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!isRecord(parsed)) throw new Error(`Invalid ratchet snapshot JSON at ${filePath}`);

  const toStrings = (key: string): string[] => {
    const val = parsed[key];
    return Array.isArray(val) ? val.filter((x): x is string => typeof x === 'string') : [];
  };

  return {
    cycles: toStrings('cycles'),
    oversizedFiles: toStrings('oversizedFiles'),
    duplicateDeps: toStrings('duplicateDeps'),
    hotfixCount: typeof parsed['hotfixCount'] === 'number' ? parsed['hotfixCount'] : 0,
    typeSuppressions: toStrings('typeSuppressions'),
  };
};

/** Builds CLI command handlers for `topo-analyze`, `layer-classify`, `arch-gate`, `ratchet`, and `changed-type-gate`. */
export const buildMetricsAndGatesHandlers = (): Readonly<Record<string, (e: GovernanceCliEvent) => Promise<GovernanceCliResponse>>> => {
  return {
    'topo-analyze': async (event) => {
      const rootDir = path.resolve(event.cwd, getOptionalFlag(event.flags, 'root') ?? '.');
      const scope = getOptionalFlag(event.flags, 'scope') ?? CLI_DEFAULTS.scope;
      const tsMod = (await import('typescript')).default;
      const report = analyzeRepoTopology(tsMod, { rootDir, targetSubdir: scope });
      return createGovSuccess('Topological analysis complete', report);
    },
    'layer-classify': async (event) => {
      const rootDir = path.resolve(event.cwd, getOptionalFlag(event.flags, 'root') ?? '.');
      const files = collectTsFiles(rootDir, new Set(DEFAULT_LINT_CONFIG.skipDirs)).map((abs) => ({
        relPath: path.relative(rootDir, abs).replace(/\\/g, '/'),
      }));
      const report = classifyArchitectureLayers(files);
      return report.ok
        ? createGovSuccess('Layer classification complete', report)
        : createGovFailure('Layer Misclassification Detected', JSON.stringify(report, null, 2), HTTP_STATUS.UNPROCESSABLE_ENTITY, report);
    },
    'arch-gate': async (event) => {
      const rootDir = path.resolve(event.cwd, getOptionalFlag(event.flags, 'root') ?? '.');
      const scope = getOptionalFlag(event.flags, 'scope') ?? CLI_DEFAULTS.scope;
      const tsMod = (await import('typescript')).default;
      const report = runArchitectureGate(tsMod, { rootDir, targetSubdir: scope });
      return report.ok
        ? createGovSuccess('Architecture gate passed', report)
        : createGovFailure('Architecture Gate Failed', report.violations.join('\n'), HTTP_STATUS.UNPROCESSABLE_ENTITY, report);
    },
    ratchet: async (event) => {
      const baselineFlag = getOptionalFlag(event.flags, 'baseline');
      const currentFlag = getOptionalFlag(event.flags, 'current');
      if (!baselineFlag || !currentFlag) {
        return createGovFailure('Usage Error', 'Usage: ratchet --baseline <file.json> --current <file.json>', HTTP_STATUS.BAD_REQUEST);
      }

      const baseline = readSnapshotJson(path.resolve(event.cwd, baselineFlag));
      const current = readSnapshotJson(path.resolve(event.cwd, currentFlag));
      const report = evaluateInvariantRatchet({
        scope: getOptionalFlag(event.flags, 'scope') ?? 'repo',
        baseline,
        current,
      });

      return report.ok
        ? createGovSuccess('Invariant ratchet passed', report)
        : createGovFailure('Invariant Ratchet Regressed', report.regressions.map((r) => r.message).join('\n'), HTTP_STATUS.UNPROCESSABLE_ENTITY, report);
    },
    'changed-type-gate': async (event) => {
      const rootDir = path.resolve(event.cwd, getOptionalFlag(event.flags, 'root') ?? '.');
      const baseRef = getOptionalFlag(event.flags, 'base') ?? CLI_DEFAULTS.baseRef;
      const diffFile = getOptionalFlag(event.flags, 'diff-file');
      const diffText = diffFile
        ? fs.readFileSync(path.resolve(event.cwd, diffFile), 'utf8')
        : execFileSync('git', ['diff', '--unified=0', `${baseRef}...HEAD`], { cwd: rootDir, encoding: 'utf8' });
      const report = evaluateChangedLinesTypeGate({ diffText });
      return report.ok
        ? createGovSuccess('Changed-lines type gate passed', report)
        : createGovFailure('Changed-Lines Type Gate Failed', report.violations.join('\n'), HTTP_STATUS.UNPROCESSABLE_ENTITY, report);
    },
  };
};
