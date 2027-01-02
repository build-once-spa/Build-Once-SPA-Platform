import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { lintController } from '../lintController.ts';

describe('deploy-cli controllers lintController', () => {
  it('maps runRfcLint pass and violations to 200 and 422 responses', async () => {
    const passDeps = await createServices({
      runRfcLint: async () => ({ ok: true, filesScanned: 5, violations: [] }),
    });
    const ok = await lintController({
      command: 'lint',
      flags: {},
      cwd: process.cwd(),
      dependencies: passDeps,
    });
    assert.equal(ok.statusCode, 200);

    const failDeps = await createServices({
      runRfcLint: async () => ({
        ok: false,
        filesScanned: 5,
        violations: ['a.ts:1: explicit any'],
      }),
    });
    const fail = await lintController({
      command: 'lint',
      flags: { 'no-frameworks': true },
      cwd: process.cwd(),
      dependencies: failDeps,
    });
    assert.equal(fail.statusCode, 422);
  });
});
