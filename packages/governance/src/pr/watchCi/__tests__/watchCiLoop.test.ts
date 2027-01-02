import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS } from '#pr/ciCompleteness/checkRunEnums.ts';
import { PR_MERGEABLE_STATE, WATCH_CI_VERDICT } from '../enums.ts';
import { formatWatchCiReport } from '../formatWatchCiReport.ts';
import type { WatchCiPolicy, WatchCiReport, WatchedPrSnapshot } from '../types.ts';
import { runWatchCiLoop } from '../watchCiLoop.ts';

const SHA_1 = '1111111aaaaaaa';
const SHA_2 = '2222222bbbbbbb';

const BASE_POLICY: WatchCiPolicy = {
  expectedChecks: ['build'],
  failFast: true,
  timeoutMs: 120_000,
  initialIntervalMs: 10_000,
  maxIntervalMs: 45_000,
  logTailLines: 2,
};

describe('pr/watchCi/watchCiLoop', () => {
  it('adapts backoff on unchanged polls, resets on SHA change, and invokes notify on completion', async () => {
    let fakeNow = 0;
    const sleeps: number[] = [];
    let pollIdx = 0;
    const sequence: WatchedPrSnapshot[][] = [
      [{
        owner: 'acme',
        repo: 'web',
        prNumber: 10,
        headRefOid: SHA_1,
        mergeable: PR_MERGEABLE_STATE.MERGEABLE,
        checks: [{
          name: 'build',
          headSha: SHA_1,
          status: CHECK_RUN_STATUS.IN_PROGRESS,
          conclusion: null,
        }],
      }],
      [{
        owner: 'acme',
        repo: 'web',
        prNumber: 10,
        headRefOid: SHA_1,
        mergeable: PR_MERGEABLE_STATE.MERGEABLE,
        checks: [{
          name: 'build',
          headSha: SHA_1,
          status: CHECK_RUN_STATUS.IN_PROGRESS,
          conclusion: null,
        }],
      }],
      [{
        owner: 'acme',
        repo: 'web',
        prNumber: 10,
        headRefOid: SHA_2,
        mergeable: PR_MERGEABLE_STATE.MERGEABLE,
        checks: [{
          name: 'build',
          headSha: SHA_2,
          status: CHECK_RUN_STATUS.IN_PROGRESS,
          conclusion: null,
        }],
      }],
      [{
        owner: 'acme',
        repo: 'web',
        prNumber: 10,
        headRefOid: SHA_2,
        mergeable: PR_MERGEABLE_STATE.MERGEABLE,
        checks: [{
          name: 'build',
          headSha: SHA_2,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SUCCESS,
        }],
      }],
    ];

    let notified: WatchCiReport | undefined;
    const report = await runWatchCiLoop({
      targets: [{ owner: 'acme', repo: 'web', prNumber: 10 }],
      policy: BASE_POLICY,
      now: () => fakeNow,
      sleep: async (ms) => {
        sleeps.push(ms);
        fakeNow += ms;
      },
      notify: (res) => {
        notified = res;
      },
      transport: {
        fetchOpenPrs: async () => sequence[pollIdx++] ?? [],
      },
    });

    assert.equal(report.ok, true);
    assert.equal(report.verdict, WATCH_CI_VERDICT.ALL_GREEN);
    assert.equal(report.polls, 4);
    assert.deepEqual(sleeps, [15_000, 22_500, 10_000]);
    assert.equal(notified?.verdict, WATCH_CI_VERDICT.ALL_GREEN);
  });

  it('pre-fetches failed job log tails on fail-fast and formats summary report', async () => {
    const report = await runWatchCiLoop({
      targets: [{ owner: 'acme', repo: 'web', prNumber: 5 }],
      policy: BASE_POLICY,
      transport: {
        fetchOpenPrs: async () => [{
          owner: 'acme',
          repo: 'web',
          prNumber: 5,
          url: 'https://github.com/acme/web/pull/5',
          headRefOid: SHA_1,
          mergeable: PR_MERGEABLE_STATE.MERGEABLE,
          checks: [{
            name: 'build',
            headSha: SHA_1,
            status: CHECK_RUN_STATUS.COMPLETED,
            conclusion: CHECK_RUN_CONCLUSION.FAILURE,
            detailsUrl: 'https://github.com/acme/web/actions/runs/1/job/444',
          }],
        }],
        fetchFailedJobLog: async (_owner, _repo, jobId, tailLines) => [`[${jobId}] tail-${tailLines}`],
      },
    });

    assert.equal(report.ok, false);
    assert.equal(report.verdict, WATCH_CI_VERDICT.FAILED);
    assert.deepEqual(report.prs[0]?.failedJobs[0]?.tailLines, ['[444] tail-2']);

    const formatted = formatWatchCiReport(report);
    assert.match(formatted, /\[watch-ci\] FAILED/);
    assert.match(formatted, /acme\/web#5 @ 1111111/);
    assert.match(formatted, /\[444\] tail-2/);
  });

  it('returns TIMED_OUT when timeoutMs expires while checks remain pending', async () => {
    let fakeNow = 0;
    const report = await runWatchCiLoop({
      targets: [{ owner: 'acme', repo: 'web', prNumber: 8 }],
      policy: { ...BASE_POLICY, timeoutMs: 5_000, initialIntervalMs: 5_000 },
      now: () => fakeNow,
      sleep: async (ms) => { fakeNow += ms; },
      transport: {
        fetchOpenPrs: async () => [{
          owner: 'acme',
          repo: 'web',
          prNumber: 8,
          headRefOid: SHA_1,
          mergeable: PR_MERGEABLE_STATE.MERGEABLE,
          checks: [{
            name: 'build',
            headSha: SHA_1,
            status: CHECK_RUN_STATUS.QUEUED,
            conclusion: null,
          }],
        }],
      },
    });

    assert.equal(report.ok, false);
    assert.equal(report.verdict, WATCH_CI_VERDICT.TIMED_OUT);
  });
});
