import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextSources } from '#context/types.ts';
import { evaluateRuleRegistry, renderRuleDigest } from '../contextRules.ts';

describe('contextRules', () => {
  it('evaluates registries, rejects unknown verbatimIds, and renders scoped sorted digests', () => {
    const sources: ContextSources = {
      core: 'c',
      modules: [{
        name: 'mod',
        description: 'd',
        body: '<!-- rule:a1 -->\ntext\n<!-- rule:a2 -->\ntext2',
      }],
      environment: [],
      ruleRegistry: {
        path: 'rules/reg.json',
        raw: JSON.stringify({
          version: '1.0',
          rules: [
            {
              id: 'R-SHOULD',
              scope: 'global',
              tier: 'SHOULD',
              title: 'Should rule',
              cues: ['DOCS'],
              module: 'mod',
              anchor: 'a1',
            },
            {
              id: 'R-MUST',
              scope: 'global',
              tier: 'MUST',
              title: 'Must rule',
              cues: ['ALWAYS'],
              module: 'mod',
              anchor: 'a2',
            },
          ],
        }),
      },
    };

    const evalOk = evaluateRuleRegistry(sources, {
      scope: 'global',
      registryPath: 'rules/reg.json',
      digest: { enabled: true, verbatimIds: [] },
    });
    assert.ok(evalOk.registry);

    const digest = renderRuleDigest(sources, {
      scope: 'global',
      registryPath: 'rules/reg.json',
      digest: { enabled: true, verbatimIds: [] },
    });
    assert.ok(digest.indexOf('R-MUST') < digest.indexOf('R-SHOULD'));

    const badVerbatim = evaluateRuleRegistry(sources, {
      scope: 'global',
      registryPath: 'rules/reg.json',
      digest: { enabled: true, verbatimIds: ['NOPE'] },
    });
    assert.equal(badVerbatim.registry, null);
    assert.ok(badVerbatim.findings.some((f) => f.code === 'rule-verbatim-unknown'));
  });
});
