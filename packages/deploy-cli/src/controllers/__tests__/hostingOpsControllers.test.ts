import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { previewCleanupController, rollbackController } from '../hostingOpsControllers.ts';

describe('deploy-cli controllers hostingOpsControllers', () => {
  it('generates dry-run preview-cleanup and rollback plans and validates flags', async () => {
    const deps = await createServices();
    const badCleanup = await previewCleanupController({
      command: 'preview-cleanup',
      flags: { bucket: 'b' },
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(badCleanup.statusCode, 400);

    const okCleanup = await previewCleanupController({
      command: 'preview-cleanup',
      flags: { pr: '42', bucket: 'my-bucket', 'dry-run': true },
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(okCleanup.statusCode, 200);

    const okRollback = await rollbackController({
      command: 'rollback',
      flags: { 'target-release': 'v1.0.0', bucket: 'my-bucket', 'dry-run': true },
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(okRollback.statusCode, 200);
  });
});
