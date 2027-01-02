import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_VERSION_LOADING_LABEL,
  DEFAULT_VERSION_MANIFEST_PATH,
  fetchVersionManifest,
  formatVersionSummary,
} from '../versionManifest.ts';

describe('runtime-base-path versionManifest', () => {
  it('fetches and parses version.json manifests cleanly using basePath resolution', async () => {
    assert.equal(DEFAULT_VERSION_MANIFEST_PATH, 'version.json');
    assert.equal(DEFAULT_VERSION_LOADING_LABEL, 'loading version.json...');

    let requestedUrl = '';
    const manifest = await fetchVersionManifest({
      basePath: '/finance/',
      fetchFn: async (input) => {
        requestedUrl = String(input);
        return new Response(JSON.stringify({
          commitSha: 'abcdef1234567890',
          releaseId: 'rel-9',
          ref: 'main',
        }), { status: 200 });
      },
    });

    assert.equal(requestedUrl, '/finance/version.json');
    assert.deepEqual(manifest, { commitSha: 'abcdef1234567890', releaseId: 'rel-9', ref: 'main' });
    assert.equal(formatVersionSummary(manifest, 'offline'), 'abcdef12 (rel-9)');
    assert.equal(formatVersionSummary(null, 'offline'), 'offline');
  });

  it('fails soft with null on HTTP error, invalid JSON payload, or network rejection', async () => {
    const httpErr = await fetchVersionManifest({
      url: '/version.json',
      fetchFn: async () => new Response('missing', { status: 404 }),
    });
    assert.equal(httpErr, null);

    const badPayload = await fetchVersionManifest({
      url: '/version.json',
      fetchFn: async () => new Response('[]', { status: 200 }),
    });
    assert.equal(badPayload, null);

    const rejected = await fetchVersionManifest({
      url: '/version.json',
      fetchFn: async () => { throw new Error('offline'); },
    });
    assert.equal(rejected, null);
  });
});
