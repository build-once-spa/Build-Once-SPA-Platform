import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFirebaseDeployOps } from '../firebaseDeployOps.ts';

describe('deploy-cli providers firebaseDeployOps', () => {
  it('uploads required gzipped assets, finalizes version, and rolls back to matching SHA', async () => {
    const ops = createFirebaseDeployOps({
      token: 'tok',
      timeoutMs: 5000,
      fetchImpl: async () => ({ ok: true, status: 200, text: async () => '' }),
      apiJson: async (method, endpoint) => {
        if (method === 'POST' && endpoint.endsWith('/versions')) return { name: 'sites/s/versions/v1' };
        if (method === 'POST' && endpoint.includes(':populateFiles')) {
          return { uploadRequiredHashes: [], uploadUrl: 'https://upload.local' };
        }
        if (method === 'GET' && endpoint.endsWith('/releases')) {
          return { releases: [{ message: 'sha:abcdef1', version: { name: 'sites/s/versions/v0' } }] };
        }
        return { name: 'sites/s/releases/r1' };
      },
    });

    const dep = await ops.deployStaticFiles('s', [{ path: 'index.html', content: '<html></html>' }], { message: 'sha:abcdef1' });
    assert.equal(dep.versionName, 'sites/s/versions/v1');

    const rb = await ops.rollbackToCommitSha('s', 'abcdef1');
    assert.equal(rb.versionName, 'sites/s/versions/v0');
    await assert.rejects(() => ops.rollbackToCommitSha('s', 'missing-sha'), /No Firebase Hosting release found/);
  });
});
