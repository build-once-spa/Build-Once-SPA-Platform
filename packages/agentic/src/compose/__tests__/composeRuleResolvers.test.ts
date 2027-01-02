import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveRegistryEntries } from '../composeRuleResolvers.ts';

describe('composeRuleResolvers', () => {
  it('fails closed when the rule registry cannot be evaluated', async () => {
    const res = await resolveRegistryEntries({
      rootDir: '/tmp',
      settings: {
        sourceDir: '.ai',
        coreFile: 'core.md',
        modulesDir: 'modules',
        environmentFile: 'modules/environment.md',
        extends: [],
        targets: [],
        rfc: {},
        rules: {},
        handoff: { path: 'HANDOFF.md', maxEntries: 10 },
      } as never,
      rfcScoreRef: 'v2.91',
      sources: {
        core: '',
        modules: [],
        environment: null,
        registry: null,
      } as never,
      sanitize: (s) => s,
    });

    assert.equal(res.ok, false);
  });
});
