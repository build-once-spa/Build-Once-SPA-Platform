import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderPreviewCleanupWorkflow, validatePreviewCleanupConcurrency } from '../previewCleanupWorkflow.ts';

describe('previewCleanupWorkflow', () => {
  it('renders valid firebase-hosting and aws-s3 preview cleanup workflows', () => {
    const fb = renderPreviewCleanupWorkflow({
      provider: 'firebase-hosting',
      gcpProjectId: 'p1',
      firebaseSiteId: 's1',
    });
    assert.match(fb, /^name: Preview Cleanup$/m);
    assert.match(fb, /gcp-project-id: p1/);
    assert.equal(validatePreviewCleanupConcurrency(fb), true);

    const s3 = renderPreviewCleanupWorkflow({ provider: 'aws-s3-cloudfront' });
    assert.match(s3, /^name: Preview Cleanup$/m);
    assert.match(s3, /spa-preview-release\.yml@main/);
    assert.equal(validatePreviewCleanupConcurrency(s3), true);

    assert.equal(validatePreviewCleanupConcurrency('on:\n  pull_request:\n    types: [opened]\n'), false);
  });
});
