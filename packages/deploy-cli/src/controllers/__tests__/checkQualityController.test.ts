import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { checkQualityController } from '../checkQualityController.ts';

describe('deploy-cli controllers checkQualityController', () => {
  it('returns 200 when repo quality contract passes and 422 when violations exist', async () => {
    const baseDeps = await createServices({
      checkRepoQualityContract: async () => ({
        ok: true,
        templatePath: '.github/pull_request_template.md',
        missingSections: [],
      }),
    });
    const okRes = await checkQualityController({
      command: 'check-quality',
      flags: {},
      cwd: process.cwd(),
      dependencies: baseDeps,
    });
    assert.equal(okRes.statusCode, 200);

    const failDeps = await createServices({
      checkRepoQualityContract: async () => ({
        ok: false,
        templatePath: '.github/pull_request_template.md',
        missingSections: ['Verification'],
      }),
    });
    const failRes = await checkQualityController({
      command: 'check-quality',
      flags: {},
      cwd: process.cwd(),
      dependencies: failDeps,
    });
    assert.equal(failRes.statusCode, 422);
  });
});
