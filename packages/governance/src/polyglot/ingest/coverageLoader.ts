import fs from 'node:fs';
import path from 'node:path';
import { evaluateThresholds, type CoverageGateReport } from '#coverage-gate/coverageGate.ts';
import { parseCoberturaXml } from './coberturaParser.ts';
import { buildCoverageReport } from './coverageReportBuilder.ts';
import { POLYGLOT_COVERAGE_FORMAT } from './ingestRegistries.ts';
import { parseCoverageAdapterInput } from './ingestSpecs.ts';
import { parseJacocoXml } from './jacocoParser.ts';
import { parseLcovCoverage } from './lcovParser.ts';
import type { CoverageAdapterInput, NormalizedCoverageReport, PolyglotCoverageFormat } from './types.ts';

/** Parses a polyglot coverage report string for the specified format. */
export const parsePolyglotCoverage = (
  format: PolyglotCoverageFormat,
  content: string,
  rootDir?: string,
): NormalizedCoverageReport => {
  if (format === POLYGLOT_COVERAGE_FORMAT.LCOV) return parseLcovCoverage(content, rootDir);
  if (format === POLYGLOT_COVERAGE_FORMAT.JACOCO) return parseJacocoXml(content);
  return parseCoberturaXml(content, rootDir);
};

/** Loads and aggregates one or more polyglot coverage reports relative to `rootDir`. */
export const loadPolyglotCoverage = (
  rootDir: string,
  inputs: readonly CoverageAdapterInput[],
): NormalizedCoverageReport => {
  if (inputs.length === 0) {
    throw new Error('At least one polyglot coverage input is required.');
  }

  const reports = inputs.map((input) => {
    const resolved = path.resolve(rootDir, input.filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Polyglot coverage file not found: ${resolved}`);
    }

    return parsePolyglotCoverage(input.format, fs.readFileSync(resolved, 'utf8'), rootDir);
  });

  if (reports.length === 1 && reports[0]) return reports[0];

  const mergedFiles = reports.flatMap((r) => r.files);
  return buildCoverageReport(reports[0]?.format ?? POLYGLOT_COVERAGE_FORMAT.LCOV, mergedFiles, {
    linesHit: reports.reduce((s, r) => s + r.linesHit, 0),
    linesTotal: reports.reduce((s, r) => s + r.linesTotal, 0),
    branchesHit: reports.reduce((s, r) => s + r.branchesHit, 0),
    branchesTotal: reports.reduce((s, r) => s + r.branchesTotal, 0),
    functionsHit: reports.reduce((s, r) => s + r.functionsHit, 0),
    functionsTotal: reports.reduce((s, r) => s + r.functionsTotal, 0),
  });
};

/** Evaluates one or more `<format>:<path>` polyglot coverage reports against coverage-gate thresholds. */
export const evaluatePolyglotCoverageGate = (
  cwd: string,
  specs: readonly string[],
  thresholds: CoverageGateReport['thresholds'],
): CoverageGateReport => {
  const normalized = loadPolyglotCoverage(cwd, specs.map(parseCoverageAdapterInput));
  return evaluateThresholds(normalized.files.length, normalized.totals, thresholds, []);
};
