import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GITOPS_PROVIDER,
  GITOPS_PROVIDERS,
  GITOPS_SYNC_MODE,
  GITOPS_SYNC_MODES,
  isGitOpsProvider,
  isGitOpsSyncMode,
} from '../gitopsValidation.ts';

describe('gitopsValidation', () => {
  it('exposes frozen GitOps enums and validates providers and sync modes', () => {
    assert.equal(Object.isFrozen(GITOPS_PROVIDER), true);
    assert.equal(Object.isFrozen(GITOPS_SYNC_MODE), true);
    assert.equal(Object.isFrozen(GITOPS_PROVIDERS), true);
    assert.equal(Object.isFrozen(GITOPS_SYNC_MODES), true);
    for (const provider of Object.values(GITOPS_PROVIDER)) {
      assert.equal(isGitOpsProvider(provider), true);
    }
    assert.equal(isGitOpsProvider('unknown'), false);
    for (const mode of Object.values(GITOPS_SYNC_MODE)) {
      assert.equal(isGitOpsSyncMode(mode), true);
    }
    assert.equal(isGitOpsSyncMode('push'), false);
  });
});
