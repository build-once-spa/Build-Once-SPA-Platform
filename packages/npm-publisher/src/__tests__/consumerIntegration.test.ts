import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { syncConsumerPackageDependencies } from '../consumerIntegration.ts';

describe('npm-publisher consumerIntegration', () => {
  it('generates registry pins, local-file overrides, and reports missing registry versions', async () => {
    const localRes = await syncConsumerPackageDependencies({
      mode: 'local-file',
      packages: [{ name: '@openclient/a', version: '1.2.0', localPath: '../a' }],
    });
    assert.equal(localRes.ok, true);
    assert.equal(localRes.dependencies['@openclient/a'], 'file:../a');

    const missingRes = await syncConsumerPackageDependencies({
      registryUrl: 'https://registry.example.com',
      scope: '@openclient',
      verifyOnRegistry: true,
      packages: [
        { name: '@openclient/a', version: '1.0.0' },
        { name: '@openclient/b', version: '2.0.0' },
      ],
      fetchImpl: async (url) => ({
        ok: url.includes('b'),
        status: url.includes('b') ? 200 : 404,
        json: async () => (url.includes('b') ? { versions: { '2.0.0': {} } } : {}),
      }),
    });
    assert.equal(missingRes.ok, false);
    assert.deepEqual(missingRes.missingOnRegistry, ['@openclient/a@1.0.0']);
    assert.equal(missingRes.dependencies['@openclient/b'], '^2.0.0');
  });
});
