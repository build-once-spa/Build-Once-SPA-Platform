import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateMergeQueue } from '../mergeQueueRules.ts';

describe('evaluateMergeQueue', () => {
  it('validates exemption rationales and flags missing queue markers/order/links', () => {
    const badExemption = evaluateMergeQueue('No ordered merge queue required — ok');
    assert.equal(badExemption.kind, 'no-ordered-queue-required');
    assert.ok(badExemption.findings.some((f) => f.code === 'merge-queue-exemption-rationale-missing'));

    const goodExemption = evaluateMergeQueue('No ordered merge queue required — single standalone documentation update.');
    assert.equal(goodExemption.findings.length, 0);

    const missingQueue = evaluateMergeQueue('# Status\nAll done.');
    assert.equal(missingQueue.findings[0]?.code, 'merge-queue-missing');

    const badQueue = evaluateMergeQueue([
      '### Merge Queue',
      '2. unlinked item without rationale',
      '3. [PR #2](https://github.com/acme/a/pull/2) short',
    ].join('\n'));
    assert.ok(badQueue.findings.some((f) => f.code === 'merge-queue-order-invalid'));
    assert.ok(badQueue.findings.some((f) => f.code === 'merge-queue-target-unlinked'));
    assert.ok(badQueue.findings.some((f) => f.code === 'merge-queue-plan-only-reminder-missing'));
  });
});
