import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGcpFirebaseHostingAdapter } from '../gcpFirebaseHostingAdapter.ts';

describe('deploy-cli providers gcpFirebaseHostingAdapter', () => {
  it('plans release, preview, preview-cleanup, and rollback for Firebase Hosting', () => {
    const adapter = createGcpFirebaseHostingAdapter();
    assert.equal(adapter.provider, 'gcp-firebase-hosting');

    const release = adapter.planRelease({
      distDir: 'dist',
      releaseId: 'v1.0.0',
      projectId: 'p1',
      siteId: 's1',
    });
    assert.equal(release.targetUrl, 'https://s1.web.app/');

    const preview = adapter.planPreview({
      distDir: 'dist',
      prNumber: 5,
      projectId: 'p1',
      siteId: 's1',
    });
    assert.equal(preview.targetUrl, 'https://s1--pr-5.web.app/');

    const cleanup = adapter.planPreviewCleanup({ prNumber: 5, projectId: 'p1', siteId: 's1' });
    assert.equal(cleanup.operation, 'preview-cleanup');

    const rollback = adapter.planRollback({
      targetReleaseId: 'v0.9.0',
      projectId: 'p1',
      siteId: 's1',
    });
    assert.equal(rollback.operation, 'rollback');

    assert.throws(() => adapter.planRelease({ distDir: 'dist', releaseId: 'v1' }), /non-empty projectId and siteId/);
  });
});
