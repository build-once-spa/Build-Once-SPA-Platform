import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';

describe('PROVIDER_DEFAULTS', () => {
  it('exposes frozen canonical provider API base URLs', () => {
    assert.equal(Object.isFrozen(PROVIDER_DEFAULTS), true);
    assert.equal(PROVIDER_DEFAULTS.githubApiBaseUrl, 'https://api.github.com');
    assert.equal(PROVIDER_DEFAULTS.gitlabApiBaseUrl, 'https://gitlab.com/api/v4');
  });
});
