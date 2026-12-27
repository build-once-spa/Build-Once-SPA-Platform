import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLOUD_SPA_ADAPTER_MAP, resolveSpaHostPolicy } from '../cloudHostContract.ts';

describe('cdk-spa-preview cloudHostContract', () => {
  it('exposes multi-cloud adapter mappings and resolves environment-aware retention policies', () => {
    assert.ok(CLOUD_SPA_ADAPTER_MAP.aws.edgeRouter.includes('CloudFront'));
    assert.ok(CLOUD_SPA_ADAPTER_MAP.cloudflare.edgeRouter.includes('Cloudflare'));

    const prod = resolveSpaHostPolicy({
      appName: 'portal',
      environment: 'prod',
      previewPrefix: '/previews/',
      releasePrefix: '/releases/',
    });
    assert.equal(prod.isProduction, true);
    assert.equal(prod.retainOnDestroy, true);
    assert.equal(prod.previewRetentionDays, 14);
    assert.equal(prod.noncurrentVersionExpirationDays, 30);
    assert.equal(prod.previewPrefix, 'previews');
    assert.equal(prod.releasePrefix, 'releases');

    const dev = resolveSpaHostPolicy({ appName: 'portal', environment: 'dev', provider: 'gcp' });
    assert.equal(dev.isProduction, false);
    assert.equal(dev.retainOnDestroy, false);
    assert.equal(dev.previewRetentionDays, 7);
    assert.equal(dev.provider, 'gcp');
  });
});
