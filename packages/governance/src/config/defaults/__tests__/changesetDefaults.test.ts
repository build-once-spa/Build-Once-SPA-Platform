import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CHANGESET_POLICY,
  DEFAULT_PREVIEW_CLIENT_GLOBS,
  DEFAULT_PREVIEW_EXCLUDE_GLOBS,
  DEFAULT_PR_POLICY,
} from '../changesetDefaults.ts';

describe('changesetDefaults', () => {
  it('exposes frozen preview glob arrays and consistent changeset policy defaults', () => {
    assert.equal(Object.isFrozen(DEFAULT_PREVIEW_CLIENT_GLOBS), true);
    assert.equal(Object.isFrozen(DEFAULT_PREVIEW_EXCLUDE_GLOBS), true);
    assert.ok(DEFAULT_PREVIEW_CLIENT_GLOBS.includes('src/**'));
    assert.ok(DEFAULT_PREVIEW_EXCLUDE_GLOBS.includes('**/*.test.ts'));
    assert.equal(DEFAULT_PR_POLICY, DEFAULT_CHANGESET_POLICY);
    assert.equal(DEFAULT_CHANGESET_POLICY.ticketPolicy.required, true);
    assert.equal(DEFAULT_CHANGESET_POLICY.diffSizeBudget.maxLines, 750);
    assert.ok(DEFAULT_CHANGESET_POLICY.diffSizeBudget.excludeGlobs.includes('**/__tests__/**'));
    assert.ok(DEFAULT_CHANGESET_POLICY.diffSizeBudget.excludeGlobs.includes('**/__fixtures__/**'));
    assert.ok(DEFAULT_CHANGESET_POLICY.diffSizeBudget.excludeGlobs.includes('examples/**'));
  });
});
