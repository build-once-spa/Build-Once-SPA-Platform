import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { executePublishPlan } from '../publishExecutor.ts';
import type { PublishPlan } from '../types.ts';

describe('npm-publisher publishExecutor', () => {
  it('aborts on invalid plans, handles EPUBLISHCONFLICT idempotently, and reports failures', async () => {
    const baseRegistry = {
      registryUrl: 'https://registry.example.com/',
      scope: '@openclient',
      authTokenEnv: 'NPM_TOKEN',
      access: 'public' as const,
      tag: 'latest',
      provenance: false,
    };

    const invalidReport = await executePublishPlan({
      ok: false,
      registry: baseRegistry,
      entries: [{
        name: '@o/bad', version: '1.0.0', dir: '.', action: 'invalid', reason: 'Missing license',
        internalDependencies: [], validationErrors: ['Missing license'],
      }],
      counts: {
        total: 1,
        publish: 0,
        skipExisting: 0,
        invalid: 1,
      },
    });
    assert.equal(invalidReport.ok, false);
    assert.equal(invalidReport.results[0]?.status, 'failed');

    const conflictPlan: PublishPlan = {
      ok: true,
      registry: baseRegistry,
      entries: [{
        name: '@o/pkg', version: '1.0.0', dir: '.', action: 'publish', reason: 'ready',
        internalDependencies: [], validationErrors: [],
      }],
      counts: {
        total: 1,
        publish: 1,
        skipExisting: 0,
        invalid: 0,
      },
    };
    const conflictReport = await executePublishPlan(conflictPlan, {
      env: { NPM_TOKEN: 'tok' },
      runner: async () => ({
        ok: false,
        code: 1,
        stdout: '',
        stderr: 'EPUBLISHCONFLICT',
      }),
    });
    assert.equal(conflictReport.ok, true);
    assert.equal(conflictReport.results[0]?.status, 'skipped');
  });
});
