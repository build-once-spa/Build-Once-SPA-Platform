import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { k8sController } from '../k8sController.ts';

describe('k8sController', () => {
  it('returns 400 for invalid action or missing live client', async () => {
    const dependencies = await createServices();
    const invalidRes = await k8sController({
      command: 'k8s',
      flags: { action: 'unknown' },
      cwd: process.cwd(),
      dependencies,
    });
    assert.equal(invalidRes.ok, false);
    assert.equal(invalidRes.statusCode, 400);

    const missingClientRes = await k8sController({
      command: 'k8s-reap',
      flags: {},
      cwd: process.cwd(),
      dependencies,
    });
    assert.equal(missingClientRes.ok, false);
    assert.equal(missingClientRes.body.type, 'Missing K8sReaperClient');

    const dryRunReap = await k8sController({
      command: 'k8s-reap',
      flags: { 'dry-run': true },
      cwd: process.cwd(),
      dependencies,
    });
    assert.equal(dryRunReap.ok, true);
  });
});
