import type { MetricsSchemaVersion } from './types.ts';

const RATCHET_SCHEMA_VERSION: MetricsSchemaVersion = '1.0';

/** Point-in-time quality and architecture baseline snapshot (`#386`). */
export interface RatchetSnapshot {
  readonly cycles: readonly string[];
  readonly oversizedFiles: readonly string[];
  readonly duplicateDeps: readonly string[];
  readonly hotfixCount: number;
  readonly typeSuppressions: readonly string[];
}

interface RatchetEvaluationInput {
  readonly scope: string;
  readonly baseline: RatchetSnapshot;
  readonly current: RatchetSnapshot;
}

interface RatchetRegression {
  readonly category: 'cycle' | 'oversized-file' | 'duplicate-dep' | 'hotfix-trend' | 'type-suppression';
  readonly target: string;
  readonly line: number;
  readonly message: string;
}

interface RatchetReport {
  readonly schemaVersion: MetricsSchemaVersion;
  readonly ok: boolean;
  readonly scope: string;
  readonly legacyUntouched: number;
  readonly regressions: readonly RatchetRegression[];
}

const findNewEntries = (
  baselineList: readonly string[],
  currentList: readonly string[],
): { added: string[]; legacyCount: number } => {
  const baseSet = new Set(baselineList);
  const added: string[] = [];
  let legacyCount = 0;

  for (const item of [...currentList].sort()) {
    if (baseSet.has(item)) legacyCount += 1;
    else added.push(item);
  }
  return { added, legacyCount };
};

/** Evaluates invariant ratchets: legacy issues pass untouched; only net-new regressions fail. */
export const evaluateInvariantRatchet = (input: RatchetEvaluationInput): RatchetReport => {
  const regressions: RatchetRegression[] = [];
  let legacyUntouched = 0;

  const checks: ReadonlyArray<{
    readonly category: RatchetRegression['category'];
    readonly base: readonly string[];
    readonly cur: readonly string[];
    readonly label: string;
  }> = [
      {
        category: 'cycle',
        base: input.baseline.cycles,
        cur: input.current.cycles,
        label: 'New dependency cycle introduced',
      },
      {
        category: 'oversized-file',
        base: input.baseline.oversizedFiles,
        cur: input.current.oversizedFiles,
        label: 'New oversized file (>250 LOC) introduced',
      },
      {
        category: 'duplicate-dep',
        base: input.baseline.duplicateDeps,
        cur: input.current.duplicateDeps,
        label: 'New duplicate dependency introduced',
      },
      {
        category: 'type-suppression',
        base: input.baseline.typeSuppressions,
        cur: input.current.typeSuppressions,
        label: 'New explicit any/@ts-* suppression introduced',
      },
    ];

  for (const check of checks) {
    const diff = findNewEntries(check.base, check.cur);
    legacyUntouched += diff.legacyCount;
    for (const target of diff.added) {
      const [filePart, linePart] = target.split(':');
      const lineNum = linePart && /^\d+$/.test(linePart) ? Number(linePart) : 1;
      regressions.push({
        category: check.category,
        target: filePart ?? target,
        line: lineNum,
        message: `${filePart ?? target}:${lineNum}: ${check.label} (${target})`,
      });
    }
  }

  if (input.current.hotfixCount > input.baseline.hotfixCount) {
    regressions.push({
      category: 'hotfix-trend',
      target: input.scope,
      line: 1,
      message: `${input.scope}:1: Hotfix trend regressed (${input.baseline.hotfixCount} -> ${input.current.hotfixCount})`,
    });
  } else {
    legacyUntouched += input.current.hotfixCount;
  }

  return {
    schemaVersion: RATCHET_SCHEMA_VERSION,
    ok: regressions.length === 0,
    scope: input.scope,
    legacyUntouched,
    regressions,
  };
};
