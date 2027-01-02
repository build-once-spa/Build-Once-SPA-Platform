import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS } from '../checkRunEnums.ts';
import { CI_COMPLETENESS_STATE } from '../enums.ts';
import { evaluateCiCompleteness } from '../evaluateCiCompleteness.ts';

const HEAD_SHA = 'abc1234deadbeef';
const STALE_SHA = '0000000oldsha00';

describe('pr/ciCompleteness/evaluateCiCompleteness', () => {
  it('returns COMPLETE_PASS when all expected checks complete with success on expectedHeadSha', () => {
    const report = evaluateCiCompleteness({
      expectedHeadSha: HEAD_SHA,
      expectedChecks: ['build', 'test'],
      observedChecks: [
        {
          name: 'build',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SUCCESS,
        },
        {
          name: 'test',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SUCCESS,
        },
        {
          name: 'optional-note',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SKIPPED,
        },
      ],
    });

    assert.equal(report.ok, true);
    assert.equal(report.state, CI_COMPLETENESS_STATE.COMPLETE_PASS);
    assert.equal(report.completedCount, 3);
    assert.equal(report.expectedCount, 2);
    assert.equal(report.totalObservedCount, 3);
    assert.deepEqual(report.missingExpectedChecks, []);
    assert.deepEqual(report.pendingChecks, []);
    assert.deepEqual(report.failedChecks, []);
  });

  it('returns SHA_MISMATCH when only stale check runs exist', () => {
    const report = evaluateCiCompleteness({
      expectedHeadSha: HEAD_SHA,
      expectedChecks: ['build'],
      observedChecks: [
        {
          name: 'build',
          headSha: STALE_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SUCCESS,
        },
      ],
    });

    assert.equal(report.ok, false);
    assert.equal(report.state, CI_COMPLETENESS_STATE.SHA_MISMATCH);
    assert.equal(report.matchedHeadShaCount, 0);
    assert.equal(report.staleHeadShaCount, 1);
  });

  it('returns MISSING_EXPECTED when a required check has not registered', () => {
    const report = evaluateCiCompleteness({
      expectedHeadSha: HEAD_SHA,
      expectedChecks: ['build', 'test'],
      observedChecks: [
        {
          name: 'build',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SUCCESS,
        },
      ],
    });

    assert.equal(report.ok, false);
    assert.equal(report.state, CI_COMPLETENESS_STATE.MISSING_EXPECTED);
    assert.deepEqual(report.missingExpectedChecks, ['test']);
  });

  it('returns PENDING when any check run is queued or in progress', () => {
    const report = evaluateCiCompleteness({
      expectedHeadSha: HEAD_SHA,
      expectedChecks: ['build', 'test'],
      observedChecks: [
        {
          name: 'build',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SUCCESS,
        },
        {
          name: 'test',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.IN_PROGRESS,
          conclusion: null,
        },
      ],
    });

    assert.equal(report.ok, false);
    assert.equal(report.state, CI_COMPLETENESS_STATE.PENDING);
    assert.deepEqual(report.pendingChecks, ['test']);
  });

  it('returns FAILED on failure conclusions or skipped/cancelled required checks', () => {
    const failedRequired = evaluateCiCompleteness({
      expectedHeadSha: HEAD_SHA,
      expectedChecks: ['build', 'test'],
      observedChecks: [
        {
          name: 'build',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.SKIPPED,
        },
        {
          name: 'test',
          headSha: HEAD_SHA,
          status: CHECK_RUN_STATUS.COMPLETED,
          conclusion: CHECK_RUN_CONCLUSION.TIMED_OUT,
        },
      ],
    });

    assert.equal(failedRequired.ok, false);
    assert.equal(failedRequired.state, CI_COMPLETENESS_STATE.FAILED);
    assert.deepEqual(failedRequired.failedChecks, ['build', 'test']);
  });
});
