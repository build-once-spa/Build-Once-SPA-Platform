import { buildCoverageReport, parseNonNegativeInt } from './coverageReportBuilder.ts';
import { POLYGLOT_COVERAGE_FORMAT } from './ingestRegistries.ts';
import { normalizeIngestPath } from './ingestSpecs.ts';
import type { NormalizedCoverageFileMetrics, NormalizedCoverageReport } from './types.ts';

interface LcovRecordState {
  currentFile: string | null;
  lf: number | undefined;
  lh: number | undefined;
  brf: number | undefined;
  brh: number | undefined;
  fnf: number | undefined;
  fnh: number | undefined;
  daTotal: number;
  daHit: number;
  brdaTotal: number;
  brdaHit: number;
  fndaTotal: number;
  fndaHit: number;
}

const createEmptyState = (): LcovRecordState => ({
  currentFile: null,
  lf: undefined,
  lh: undefined,
  brf: undefined,
  brh: undefined,
  fnf: undefined,
  fnh: undefined,
  daTotal: 0,
  daHit: 0,
  brdaTotal: 0,
  brdaHit: 0,
  fndaTotal: 0,
  fndaHit: 0,
});

/** Parses an `lcov.info` coverage report into unified line, branch, and function metrics. */
export const parseLcovCoverage = (content: string, rootDir?: string): NormalizedCoverageReport => {
  if (!content.trim()) throw new Error('Invalid lcov report: input is empty.');

  const files: NormalizedCoverageFileMetrics[] = [];
  let state = createEmptyState();

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('TN:')) continue;

    if (line.startsWith('SF:')) {
      state.currentFile = normalizeIngestPath(line.slice(3), rootDir);
      continue;
    }

    if (line === 'end_of_record') {
      if (!state.currentFile) throw new Error('Invalid lcov report: end_of_record without SF.');

      files.push({
        file: state.currentFile,
        linesHit: state.lh ?? state.daHit,
        linesTotal: state.lf ?? state.daTotal,
        branchesHit: state.brh ?? state.brdaHit,
        branchesTotal: state.brf ?? state.brdaTotal,
        functionsHit: state.fnh ?? state.fndaHit,
        functionsTotal: state.fnf ?? state.fndaTotal,
      });

      state = createEmptyState();
      continue;
    }

    if (line.startsWith('LF:')) state.lf = parseNonNegativeInt(line.slice(3), 'LF');
    else if (line.startsWith('LH:')) state.lh = parseNonNegativeInt(line.slice(3), 'LH');
    else if (line.startsWith('BRF:')) state.brf = parseNonNegativeInt(line.slice(4), 'BRF');
    else if (line.startsWith('BRH:')) state.brh = parseNonNegativeInt(line.slice(4), 'BRH');
    else if (line.startsWith('FNF:')) state.fnf = parseNonNegativeInt(line.slice(4), 'FNF');
    else if (line.startsWith('FNH:')) state.fnh = parseNonNegativeInt(line.slice(4), 'FNH');
    else if (line.startsWith('DA:')) {
      state.daTotal += 1;
      if (parseNonNegativeInt(line.slice(3).split(',')[1] ?? '0', 'DA hits') > 0) state.daHit += 1;
    } else if (line.startsWith('BRDA:')) {
      const hits = (line.slice(5).split(',')[3] ?? '-').trim();
      state.brdaTotal += 1;
      if (hits !== '-' && parseNonNegativeInt(hits, 'BRDA hits') > 0) state.brdaHit += 1;
    } else if (line.startsWith('FNDA:')) {
      state.fndaTotal += 1;
      if (parseNonNegativeInt(line.slice(5).split(',')[0] ?? '0', 'FNDA hits') > 0) state.fndaHit += 1;
    }
  }

  if (files.length === 0) throw new Error('Invalid lcov report: no coverage records found.');
  return buildCoverageReport(POLYGLOT_COVERAGE_FORMAT.LCOV, files);
};
