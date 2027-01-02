import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS } from '#pr/ciCompleteness/checkRunEnums.ts';
import {
  PR_MERGEABLE_STATE,
  WATCH_CI_VERDICT,
  isPrMergeableState,
  isWatchCiVerdict,
} from '../enums.ts';
import { computeNextPollIntervalMs, evaluateWatchBatch } from '../evaluateWatchBatch.ts';
import type { WatchedPrSnapshot } from '../types.ts';

const SHA_A = 'aaaaaaa1111111';
const SHA_B = 'bbbbbbb2222222';

const makePr = (overrides: Partial<WatchedPrSnapshot> = {}): WatchedPrSnapshot => ({
  owner: 'acme',
  repo: 'web',
  prNumber: 42,
  url: 'https://github.com/acme/web/pull/42',
  headRefOid: SHA_A,
  mergeable: PR_MERGEABLE_STATE.MERGEABLE,
  checks: [
    {
      name: 'build',
      headSha: SHA_A,
      status: CHECK_RUN_STATUS.COMPLETED,
      conclusion: CHECK_RUN_CONCLUSION.SUCCESS,
    },
  ],
  ...overrides,
});

describe('pr/watchCi/evaluateWatchBatch', () => {
  it('validates enum guards', () => {
    assert.equal(isWatchCiVerdict(WATCH_CI_VERDICT.ALL_GREEN), true);
    assert.equal(isWatchCiVerdict('UNKNOWN_VERDICT'), false);
    assert.equal(isPrMergeableState(PR_MERGEABLE_STATE.CONFLICTING), true);
    assert.equal(isPrMergeableState('INVALID'), false);
  });

  it('returns NO_OPEN_PRS and immediate exit when snapshot list is empty', () => {
    const batch = evaluateWatchBatch({ prs: [], expectedChecks: ['build'], failFast: true });
    assert.equal(batch.ok, true);
    assert.equal(batch.verdict, WATCH_CI_VERDICT.NO_OPEN_PRS);
    assert.equal(batch.shouldExit, true);
  });

  it('returns ALL_GREEN when all PRs pass and are mergeable', () => {
    const batch = evaluateWatchBatch({
      prs: [makePr()],
      expectedChecks: ['build'],
      failFast: true,
    });
    assert.equal(batch.ok, true);
    assert.equal(batch.verdict, WATCH_CI_VERDICT.ALL_GREEN);
    assert.equal(batch.shouldExit, true);
  });

  it('detects CONFLICTING even when all CI checks pass', () => {
    const batch = evaluateWatchBatch({
      prs: [makePr({ mergeable: PR_MERGEABLE_STATE.CONFLICTING })],
      expectedChecks: ['build'],
      failFast: true,
    });
    assert.equal(batch.ok, false);
    assert.equal(batch.verdict, WATCH_CI_VERDICT.CONFLICTING);
    assert.equal(batch.shouldExit, true);
  });

  it('exits immediately under failFast on first FAILED PR while another PR is pending', () => {
    const failing = makePr({
      prNumber: 1,
      checks: [{
        name: 'build',
        headSha: SHA_A,
        status: CHECK_RUN_STATUS.COMPLETED,
        conclusion: CHECK_RUN_CONCLUSION.FAILURE,
      }],
    });
    const pending = makePr({
      prNumber: 2,
      headRefOid: SHA_B,
      checks: [{
        name: 'build',
        headSha: SHA_B,
        status: CHECK_RUN_STATUS.IN_PROGRESS,
        conclusion: null,
      }],
    });

    const fast = evaluateWatchBatch({
      prs: [failing, pending],
      expectedChecks: ['build'],
      failFast: true,
    });
    assert.equal(fast.verdict, WATCH_CI_VERDICT.FAILED);
    assert.equal(fast.shouldExit, true);

    const waitAll = evaluateWatchBatch({
      prs: [failing, pending],
      expectedChecks: ['build'],
      failFast: false,
    });
    assert.equal(waitAll.verdict, WATCH_CI_VERDICT.FAILED);
    assert.equal(waitAll.shouldExit, false);
  });

  it('ramps interval on unchanged polls up to max and resets on state change', () => {
    const step1 = computeNextPollIntervalMs(10_000, false, 10_000, 45_000);
    const step2 = computeNextPollIntervalMs(step1, false, 10_000, 45_000);
    const step3 = computeNextPollIntervalMs(step2, false, 10_000, 45_000);
    const step4 = computeNextPollIntervalMs(step3, false, 10_000, 45_000);
    assert.equal(step1, 15_000);
    assert.equal(step2, 22_500);
    assert.equal(step3, 33_750);
    assert.equal(step4, 45_000);

    const reset = computeNextPollIntervalMs(45_000, true, 10_000, 45_000);
    assert.equal(reset, 10_000);
  });
});
