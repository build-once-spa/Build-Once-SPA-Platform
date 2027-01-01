import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GITOPS_PROVIDERS,
  GITOPS_SYNC_MODES,
  isGitOpsProvider,
  isGitOpsSyncMode,
} from '../gitopsValidation.ts';

describe('gitopsValidation', () => {
  it('exposes frozen GitOps enums and validates providers and sync modes', () => {
    assert.equal(Object.isFrozen(GITOPS_PROVIDERS), true);
    assert.equal(Object.isFrozen(GITOPS_SYNC_MODES), true);
    assert.equal(isGitOpsProvider('argocd'), true);
    assert.equal(isGitOpsProvider('flux'), true);
    assert.equal(isGitOpsProvider('unknown'), false);
    assert.equal(isGitOpsSyncMode('automated'), true);
    assert.equal(isGitOpsSyncMode('manual'), true);
    assert.equal(isGitOpsSyncMode('push'), false);
  });
});
