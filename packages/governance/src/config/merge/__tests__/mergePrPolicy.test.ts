import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_CHANGESET_POLICY } from '#config/defaults/changesetDefaults.ts';
import { dedupeStrings, mergePrPolicy } from '../mergePrPolicy.ts';

describe('mergePrPolicy', () => {
  it('deduplicates strings and supports boolean or object conventionalTitle overrides', () => {
    assert.deepEqual(dedupeStrings(['a', 'b']), ['a', 'b']);
    assert.deepEqual(dedupeStrings(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);

    const disabled = mergePrPolicy(DEFAULT_CHANGESET_POLICY, { conventionalTitle: false });
    assert.equal(disabled.conventionalTitle.enabled, false);

    const custom = mergePrPolicy(DEFAULT_CHANGESET_POLICY, {
      conventionalTitle: { requireScope: true, types: ['feat', 'fix'] },
      diffSizeBudget: { warnLines: 200, maxLines: 500 },
      previewTesting: { mode: 'error', requireSadPath: false },
    });
    assert.equal(custom.conventionalTitle.requireScope, true);
    assert.deepEqual(custom.conventionalTitle.types, ['feat', 'fix']);
    assert.equal(custom.diffSizeBudget.maxLines, 500);
    assert.equal(custom.previewTesting.mode, 'error');
  });
});
