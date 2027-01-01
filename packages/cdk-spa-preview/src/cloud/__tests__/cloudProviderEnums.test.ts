import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLOUD_PROVIDER_ID, isCloudProviderId } from '../cloudProviderEnums.ts';

describe('cdk-spa-preview cloudProviderEnums', () => {
  it('validates cloud provider ids with a frozen enum', () => {
    assert.equal(Object.isFrozen(CLOUD_PROVIDER_ID), true);
    assert.equal(isCloudProviderId('aws'), true);
    assert.equal(isCloudProviderId('gcp'), true);
    assert.equal(isCloudProviderId('cloudflare'), true);
    assert.equal(isCloudProviderId('github-pages'), true);
    assert.equal(isCloudProviderId('azure'), false);
    assert.equal(isCloudProviderId(undefined), false);
  });
});
