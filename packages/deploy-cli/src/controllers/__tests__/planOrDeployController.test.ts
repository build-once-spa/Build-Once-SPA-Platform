import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { planOrDeployController } from '../planOrDeployController.ts';

describe('deploy-cli controllers planOrDeployController', () => {
  it('validates provider/mode flags and generates AWS and Firebase hosting plans', async () => {
    const deps = await createServices();
    const badProvider = await planOrDeployController({
      command: 'plan', flags: {
        mode: 'preview',
        dist: 'dist',
        provider: 'unknown',
        bucket: 'b',
      }, cwd: process.cwd(), dependencies: deps,
    });
    assert.equal(badProvider.statusCode, 400);

    const awsPlan = await planOrDeployController({
      command: 'plan',
      flags: {
        mode: 'preview',
        dist: 'dist',
        bucket: 'my-bucket',
        pr: '7',
      },
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(awsPlan.statusCode, 200);

    const fbPlan = await planOrDeployController({
      command: 'plan',
      flags: {
        mode: 'release',
        dist: 'dist',
        project: 'proj',
        site: 'site-1',
        'release-id': 'v2',
      },
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(fbPlan.statusCode, 200);
  });
});
