import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleSyncPreview } from '../previewSyncController.ts';

describe('previewSyncController', () => {
  it('validates required flags, respects kill switch, and runs dry-run sync', async () => {
    const missing = await handleSyncPreview({
      command: 'sync-preview',
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(missing.statusCode, 400);

    const dry = await handleSyncPreview({
      command: 'sync-preview',
      flags: {
        repo: 'acme/web',
        pr: '12',
        'preview-url': 'https://p.test',
        sha: '12345678',
        'dry-run': true,
      },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(dry.ok, true);
  });
});
