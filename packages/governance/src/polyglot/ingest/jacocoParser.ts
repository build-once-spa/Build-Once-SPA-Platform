import { buildCoverageReport, parseNonNegativeInt, parseXmlAttr } from './coverageReportBuilder.ts';
import { POLYGLOT_COVERAGE_FORMAT } from './ingestRegistries.ts';
import type { NormalizedCoverageFileMetrics, NormalizedCoverageReport } from './types.ts';

interface CounterBucket {
  linesHit: number;
  linesTotal: number;
  branchesHit: number;
  branchesTotal: number;
  functionsHit: number;
  functionsTotal: number;
  hasLineCounter: boolean;
}

const extractCounters = (xmlFragment: string): CounterBucket => {
  const bucket: CounterBucket = {
    linesHit: 0,
    linesTotal: 0,
    branchesHit: 0,
    branchesTotal: 0,
    functionsHit: 0,
    functionsTotal: 0,
    hasLineCounter: false,
  };

  for (const match of xmlFragment.matchAll(/<counter\s+([^>]+?)\/?>/g)) {
    const attrs = match[1] ?? '';
    const type = parseXmlAttr(attrs, 'type');
    const missed = parseNonNegativeInt(parseXmlAttr(attrs, 'missed') ?? '0', 'counter.missed');
    const covered = parseNonNegativeInt(parseXmlAttr(attrs, 'covered') ?? '0', 'counter.covered');

    if (type === 'LINE') {
      bucket.linesHit += covered;
      bucket.linesTotal += covered + missed;
      bucket.hasLineCounter = true;
    } else if (type === 'BRANCH') {
      bucket.branchesHit += covered;
      bucket.branchesTotal += covered + missed;
    } else if (type === 'METHOD') {
      bucket.functionsHit += covered;
      bucket.functionsTotal += covered + missed;
    }
  }

  return bucket;
};

/** Parses a JaCoCo XML report into unified line, branch, and method coverage metrics. */
export const parseJacocoXml = (xml: string): NormalizedCoverageReport => {
  if (!xml.trim() || !/<report\b/.test(xml)) {
    throw new Error('Invalid JaCoCo XML: missing <report> root element.');
  }

  const files: NormalizedCoverageFileMetrics[] = [];
  for (const pkgMatch of xml.matchAll(/<package\s+([^>]+)>([\s\S]*?)<\/package>/g)) {
    const pkgName = parseXmlAttr(pkgMatch[1] ?? '', 'name') ?? '';
    const pkgBody = pkgMatch[2] ?? '';

    for (const sfMatch of pkgBody.matchAll(/<sourcefile\s+([^>]+)>([\s\S]*?)<\/sourcefile>/g)) {
      const sfName = parseXmlAttr(sfMatch[1] ?? '', 'name') ?? 'unknown';
      const filePath = pkgName ? `${pkgName}/${sfName}` : sfName;
      const counts = extractCounters(sfMatch[2] ?? '');

      files.push({
        file: filePath,
        linesHit: counts.linesHit,
        linesTotal: counts.linesTotal,
        branchesHit: counts.branchesHit,
        branchesTotal: counts.branchesTotal,
        functionsHit: counts.functionsHit,
        functionsTotal: counts.functionsTotal,
      });
    }
  }

  const strippedPackages = xml.replace(/<package\b[\s\S]*?<\/package>/g, '');
  const rootCounts = extractCounters(strippedPackages);
  if (!rootCounts.hasLineCounter && files.length === 0) {
    throw new Error('Invalid JaCoCo XML: missing LINE coverage counters.');
  }

  return buildCoverageReport(
    POLYGLOT_COVERAGE_FORMAT.JACOCO,
    files,
    rootCounts.hasLineCounter ? rootCounts : undefined,
  );
};
