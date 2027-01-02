import type { ParsedCoverageTotals } from '#coverage-gate/coverageHelpers.ts';
import type {
  NormalizedCoverageFileMetrics,
  NormalizedCoverageReport,
  PolyglotCoverageFormat,
} from './types.ts';

const toPct = (hit: number, total: number): number => {
  return total === 0 ? 100 : Number(((hit / total) * 100).toFixed(2));
};

/** Parses a non-negative integer string, failing closed on invalid input. */
export const parseNonNegativeInt = (raw: string, label: string): number => {
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Invalid non-negative integer for ${label}: "${raw}".`);
  }

  return parsed;
};

/** Extracts an XML attribute value from a tag attribute string. */
export const parseXmlAttr = (attrs: string, name: string): string | undefined => {
  const match = attrs.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`));
  return match?.[1];
};

/** Builds a `NormalizedCoverageReport` from per-file metrics and optional aggregate overrides. */
export const buildCoverageReport = (
  format: PolyglotCoverageFormat,
  files: readonly NormalizedCoverageFileMetrics[],
  totalsOverride?: {
    readonly linesHit: number;
    readonly linesTotal: number;
    readonly branchesHit: number;
    readonly branchesTotal: number;
    readonly functionsHit: number;
    readonly functionsTotal: number;
  },
): NormalizedCoverageReport => {
  const linesHit = totalsOverride?.linesHit ?? files.reduce((sum, f) => sum + f.linesHit, 0);
  const linesTotal = totalsOverride?.linesTotal ?? files.reduce((sum, f) => sum + f.linesTotal, 0);
  const branchesHit = totalsOverride?.branchesHit ?? files.reduce((sum, f) => sum + f.branchesHit, 0);
  const branchesTotal = totalsOverride?.branchesTotal ?? files.reduce((sum, f) => sum + f.branchesTotal, 0);
  const functionsHit = totalsOverride?.functionsHit ?? files.reduce((sum, f) => sum + (f.functionsHit ?? 0), 0);
  const functionsTotal = totalsOverride?.functionsTotal ?? files.reduce((sum, f) => sum + (f.functionsTotal ?? 0), 0);

  const totals: ParsedCoverageTotals = {
    linesPct: toPct(linesHit, linesTotal),
    branchesPct: toPct(branchesHit, branchesTotal),
    funcsPct: toPct(functionsHit, functionsTotal),
  };

  return {
    format,
    linesHit,
    linesTotal,
    branchesHit,
    branchesTotal,
    functionsHit,
    functionsTotal,
    totals,
    files,
  };
};
