import { buildCoverageReport, parseNonNegativeInt, parseXmlAttr } from './coverageReportBuilder.ts';
import { POLYGLOT_COVERAGE_FORMAT } from './ingestRegistries.ts';
import { normalizeIngestPath } from './ingestSpecs.ts';
import type { NormalizedCoverageFileMetrics, NormalizedCoverageReport } from './types.ts';

const parseClassMetrics = (xml: string, rootDir?: string): NormalizedCoverageFileMetrics[] => {
  const files: NormalizedCoverageFileMetrics[] = [];

  for (const clsMatch of xml.matchAll(/<class\s+([^>]+)>([\s\S]*?)<\/class>/g)) {
    const filename = normalizeIngestPath(parseXmlAttr(clsMatch[1] ?? '', 'filename'), rootDir);
    const body = clsMatch[2] ?? '';
    let linesTotal = 0;
    let linesHit = 0;
    let branchesTotal = 0;
    let branchesHit = 0;

    for (const lineMatch of body.matchAll(/<line\s+([^>]+?)\/?>/g)) {
      const attrs = lineMatch[1] ?? '';
      const hits = parseNonNegativeInt(parseXmlAttr(attrs, 'hits') ?? '0', 'line.hits');
      linesTotal += 1;
      if (hits > 0) linesHit += 1;

      if (parseXmlAttr(attrs, 'branch') === 'true') {
        const frac = parseXmlAttr(attrs, 'condition-coverage')?.match(/\((\d+)\/(\d+)\)/);
        if (frac?.[1] && frac[2]) {
          branchesHit += parseNonNegativeInt(frac[1], 'branch.hit');
          branchesTotal += parseNonNegativeInt(frac[2], 'branch.total');
        } else {
          branchesTotal += 2;
          if (hits > 0) branchesHit += 1;
        }
      }
    }

    if (linesTotal > 0) files.push({
      file: filename,
      linesHit,
      linesTotal,
      branchesHit,
      branchesTotal,
    });
  }

  return files;
};

/** Parses a Cobertura XML report (`pytest-cov`, `.NET coverlet`) into unified coverage metrics. */
export const parseCoberturaXml = (xml: string, rootDir?: string): NormalizedCoverageReport => {
  const rootMatch = xml.match(/<coverage\s+([^>]+)>/);
  if (!xml.trim() || !rootMatch) {
    throw new Error('Invalid Cobertura XML: missing <coverage> root element.');
  }

  const rootAttrs = rootMatch[1] ?? '';
  const files = parseClassMetrics(xml, rootDir);
  const lv = parseXmlAttr(rootAttrs, 'lines-valid');
  const lc = parseXmlAttr(rootAttrs, 'lines-covered');
  const bv = parseXmlAttr(rootAttrs, 'branches-valid');
  const bc = parseXmlAttr(rootAttrs, 'branches-covered');

  if (lv !== undefined && lc !== undefined) {
    return buildCoverageReport(POLYGLOT_COVERAGE_FORMAT.COBERTURA, files, {
      linesHit: parseNonNegativeInt(lc, 'lines-covered'),
      linesTotal: parseNonNegativeInt(lv, 'lines-valid'),
      branchesHit: bc !== undefined ? parseNonNegativeInt(bc, 'branches-covered') : files.reduce((s, f) => s + f.branchesHit, 0),
      branchesTotal: bv !== undefined ? parseNonNegativeInt(bv, 'branches-valid') : files.reduce((s, f) => s + f.branchesTotal, 0),
      functionsHit: 0,
      functionsTotal: 0,
    });
  }

  if (files.length > 0) return buildCoverageReport(POLYGLOT_COVERAGE_FORMAT.COBERTURA, files);

  const lineRateRaw = parseXmlAttr(rootAttrs, 'line-rate');
  if (lineRateRaw !== undefined) {
    const lineRate = Number.parseFloat(lineRateRaw);
    const branchRate = Number.parseFloat(parseXmlAttr(rootAttrs, 'branch-rate') ?? '1');
    if (!Number.isFinite(lineRate) || !Number.isFinite(branchRate)) {
      throw new Error('Invalid Cobertura XML: malformed line-rate or branch-rate.');
    }

    return buildCoverageReport(POLYGLOT_COVERAGE_FORMAT.COBERTURA, files, {
      linesHit: Math.round(lineRate * 1000),
      linesTotal: 1000,
      branchesHit: Math.round(branchRate * 1000),
      branchesTotal: 1000,
      functionsHit: 0,
      functionsTotal: 0,
    });
  }

  throw new Error('Invalid Cobertura XML: missing coverage counts and rates.');
};
