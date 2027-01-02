import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type { ParityScorecard } from './types.ts';

/** Renders a parity benchmark scorecard as a Markdown report. */
export const formatParityScorecardMarkdown = (scorecard: ParityScorecard): string => {
  const lines: string[] = [
    `# LLM Parity Benchmark Scorecard`,
    '',
    `- **Status:** ${scorecard.overallPassed ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL}`,
    `- **Endpoint:** \`${scorecard.baseUrl}\` (\`${scorecard.apiStyle}\`, egress: \`${scorecard.egressPolicy}\`)`,
    `- **Timestamp:** ${scorecard.timestamp}`,
    '',
    '| Suite | Status | Score | Target | p50 (ms) | p95 (ms) |',
    '| --- | --- | --- | --- | --- | --- |',
  ];

  for (const s of scorecard.suites) {
    const status = s.passed ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL;
    lines.push(
      `| \`${s.suite}\` | ${status} | ${s.scorePct}% (${s.passedSamples}/${s.samples}) | ${s.targetLabel} | ${s.p50LatencyMs} | ${s.p95LatencyMs} |`,
    );
  }

  const failures = scorecard.suites.flatMap((s) => s.details.map((d) => `- \`${s.suite}\`: ${d}`));
  if (failures.length > 0) {
    lines.push('', '## Diagnostics', '', ...failures);
  }

  return lines.join('\n');
};
