import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CI_COMPLETENESS_STATE } from '#pr/ciCompleteness/enums.ts';
import { PR_MERGEABLE_STATE, WATCH_CI_VERDICT } from '../enums.ts';
import { formatWatchCiReport } from '../formatWatchCiReport.ts';
import type { WatchCiReport } from '../types.ts';

describe('pr/watchCi/formatWatchCiReport', () => {
  it('formats header only when no PRs are present', () => {
    const report: WatchCiReport = {
      ok: true,
      verdict: WATCH_CI_VERDICT.NO_OPEN_PRS,
      polls: 1,
      elapsedMs: 250,
      prs: [],
      message: 'No open PRs found.',
    };
    const out = formatWatchCiReport(report);
    assert.match(out, /^\[watch-ci\] NO_OPEN_PRS \(1 poll\(s\), 0\.3s\) — No open PRs found\.$/);
  });

  it('formats CONFLICTING badge, missing expected checks, and failed job log tails', () => {
    const report: WatchCiReport = {
      ok: false,
      verdict: WATCH_CI_VERDICT.FAILED,
      polls: 2,
      elapsedMs: 12_000,
      message: 'Failed.',
      prs: [
        {
          owner: 'acme',
          repo: 'web',
          prNumber: 9,
          url: 'https://github.com/acme/web/pull/9',
          headRefOid: 'deadbeef1234',
          mergeable: PR_MERGEABLE_STATE.CONFLICTING,
          verdict: WATCH_CI_VERDICT.CONFLICTING,
          completeness: {
            ok: false,
            state: CI_COMPLETENESS_STATE.MISSING_EXPECTED,
            expectedHeadSha: 'deadbeef1234',
            matchedHeadShaCount: 1,
            staleHeadShaCount: 0,
            completedCount: 0,
            expectedCount: 1,
            totalObservedCount: 1,
            missingExpectedChecks: ['lint'],
            pendingChecks: ['build'],
            failedChecks: ['test'],
            message: 'failed',
          },
          failedJobs: [
            {
              jobName: 'test',
              detailsUrl: 'https://github.com/acme/web/actions/runs/1/job/2',
              jobId: '2',
              tailLines: ['Error: assertion failed'],
            },
          ],
        },
      ],
    };

    const out = formatWatchCiReport(report);
    assert.match(out, /\[CONFLICTING\]/);
    assert.match(out, /Failed checks: test/);
    assert.match(out, /Missing expected: lint/);
    assert.match(out, /Error: assertion failed/);
  });
});
