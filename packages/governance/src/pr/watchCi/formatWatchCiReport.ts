import { WATCH_CI_VERDICT } from './enums.ts';
import type { WatchCiPrResult, WatchCiReport } from './types.ts';

const formatPrLine = (pr: WatchCiPrResult): string[] => {
  const shortSha = pr.headRefOid.slice(0, 7);
  const completed = pr.completeness.completedCount;
  const total = pr.completeness.totalObservedCount;
  const pending = pr.completeness.pendingChecks.length;
  const mergeNote = pr.verdict === WATCH_CI_VERDICT.CONFLICTING ? ' [CONFLICTING]' : '';
  const urlSuffix = pr.url ? ` (${pr.url})` : '';

  const lines: string[] = [
    `- ${pr.owner}/${pr.repo}#${pr.prNumber} @ ${shortSha} — ${pr.verdict}${mergeNote}: ${completed}/${total} completed (${pending} pending)${urlSuffix}`,
  ];

  if (pr.completeness.failedChecks.length > 0) {
    lines.push(`  Failed checks: ${pr.completeness.failedChecks.join(', ')}`);
  }

  if (pr.completeness.missingExpectedChecks.length > 0) {
    lines.push(`  Missing expected: ${pr.completeness.missingExpectedChecks.join(', ')}`);
  }

  for (const job of pr.failedJobs) {
    const jobLink = job.detailsUrl ? ` — ${job.detailsUrl}` : '';
    lines.push(`  Job ${job.jobName}${jobLink}`);
    if (job.tailLines.length > 0) {
      for (const tailLine of job.tailLines) lines.push(`    ${tailLine}`);
    }
  }
  return lines;
};

/** Formats a `WatchCiReport` into a concise human-readable markdown/text summary. */
export const formatWatchCiReport = (report: WatchCiReport): string => {
  const elapsedSec = (report.elapsedMs / 1000).toFixed(1);
  const header = `[watch-ci] ${report.verdict} (${report.polls} poll(s), ${elapsedSec}s) — ${report.message}`;
  if (report.prs.length === 0) return header;

  const body = report.prs.flatMap(formatPrLine);
  return [header, ...body].join('\n');
};
