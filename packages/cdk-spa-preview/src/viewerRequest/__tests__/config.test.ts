import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeViewerRequestConfig } from '../config.ts';

describe('cdk-spa-preview viewerRequest config', () => {
  it('normalizes subpath arrays, filters unsafe root segments, and clamps canary rollout', () => {
    const fromArray = normalizeViewerRequestConfig(['/previews/', 'bad/seg', 'releases']);
    assert.deepEqual(fromArray.roots, ['previews', 'releases']);
    assert.equal(fromArray.accessConfig.enabled, false);
    assert.equal(fromArray.canaryConfig.enabled, false);

    const fromOpts = normalizeViewerRequestConfig({
      previewPrefix: 'bad/seg',
      previewAccessControl: { allowedTokens: ['t1', ''], headerName: 'X-Preview-Token' },
      canary: { canaryReleasePath: 'releases/v2/', rolloutPercentage: 150 },
    });
    assert.equal(fromOpts.accessConfig.previewPrefix, 'previews');
    assert.equal(fromOpts.accessConfig.headerName, 'x-preview-token');
    assert.equal(fromOpts.canaryConfig.enabled, true);
    assert.equal(fromOpts.canaryConfig.rolloutPercentage, 100);
    assert.equal(fromOpts.canaryConfig.releasePath, '/releases/v2');
  });
});
