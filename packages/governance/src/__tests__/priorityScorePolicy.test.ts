import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  computePriorityScore,
  mergeGovernanceConfig,
  orderByPriorityScore,
  resolvePriorityScorePolicy,
} from '../index.ts';

describe('computed Priority Score policy and ordering', () => {
  it('should compute ROI / effort-days with rounding and reject missing or invalid inputs', () => {
    assert.deepEqual(computePriorityScore(6, 4), { ok: true, score: 1.5 });
    assert.deepEqual(computePriorityScore(6, 4.5), { ok: true, score: 1.33 });
    assert.deepEqual(computePriorityScore(7, 0.5, 0), { ok: true, score: 14 });
    assert.deepEqual(computePriorityScore(undefined, 1), { ok: false, reason: 'missing-roi' });
    assert.deepEqual(computePriorityScore(5, undefined), { ok: false, reason: 'missing-effort' });
    assert.deepEqual(computePriorityScore(5, 0), { ok: false, reason: 'invalid-effort' });
    assert.deepEqual(computePriorityScore(Number.NaN, 1), { ok: false, reason: 'invalid-roi' });
  });

  it('should resolve policy defaults/merge overrides and order candidates deterministically', () => {
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      ticketSync: {
        priorityScore: {
          fieldName: 'Impact',
          legacyFieldNames: ['Legacy'],
          decimals: 3,
          mode: 'warn',
        }
      },
    });
    const policy = resolvePriorityScorePolicy(merged.ticketSync.priorityScore);
    assert.equal(policy.fieldName, 'Impact');
    assert.equal(policy.mode, 'warn');
    assert.deepEqual(policy.legacyFieldNames, ['Legacy']);
    assert.equal(policy.decimals, 3);
    assert.equal(policy.roiFieldName, 'ROI');

    const ordered = orderByPriorityScore([
      {
        repo: 'acme/b',
        issueNumber: 2,
        score: 2,
        roi: 4,
        effortDays: 2,
      },
      {
        repo: 'acme/a',
        issueNumber: 1,
        score: 2,
        roi: 6,
        effortDays: 3,
      },
      {
        repo: 'acme/a',
        issueNumber: 3,
        score: 4,
        roi: 8,
        effortDays: 2,
      },
    ]);
    assert.deepEqual(ordered.map((row) => `${row.repo}#${row.issueNumber}`), ['acme/a#3', 'acme/a#1', 'acme/b#2']);
  });

});
