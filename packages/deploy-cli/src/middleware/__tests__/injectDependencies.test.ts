import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { injectDependencies } from '../injectDependencies.ts';

describe('deploy-cli middleware injectDependencies', () => {
  it('injects resolved CLI dependencies into the downstream controller event', async () => {
    const mw = injectDependencies(async () => createServices());
    const res = await mw(
      { command: 'help', flags: {}, cwd: process.cwd() },
      async (ev) => ({
        statusCode: 200,
        ok: true,
        body: { code: 200, type: 'OK', message: typeof ev.dependencies?.stampVersionManifest },
      }),
    );
    assert.equal(res.body.message, 'function');
  });
});
