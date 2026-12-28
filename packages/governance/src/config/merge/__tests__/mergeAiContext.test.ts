import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { mergeAiContext } from '../mergeAiContext.ts';

describe('mergeAiContext', () => {
  it('returns base untouched when override is omitted', () => {
    assert.equal(mergeAiContext(DEFAULT_AI_CONTEXT_CONFIG), DEFAULT_AI_CONTEXT_CONFIG);
  });

  it('auto-enables rules digest when registry sources are provided and merges nested sections', () => {
    const merged = mergeAiContext(DEFAULT_AI_CONTEXT_CONFIG, {
      sourceDir: '.custom-ai',
      budgets: { alwaysLoadedBytes: 8192 },
      rfc: { ref: 'v2.48' },
      rules: {
        extends: ['base-pack'],
        registryPath: 'rules/registry.json',
        patches: [{ op: 'disable', id: 'CORE-TEST-01' }],
      },
      bundle: { sections: [{ kind: 'file', path: '.ai/core.md', heading: 'Core' }] },
    });

    assert.equal(merged.sourceDir, '.custom-ai');
    assert.equal(merged.budgets.alwaysLoadedBytes, 8192);
    assert.equal(merged.rfc.ref, 'v2.48');
    assert.equal(merged.rules.digest.enabled, true);
    assert.deepEqual(merged.rules.extends, ['base-pack']);
    assert.equal(merged.bundle?.sections.length, 1);
  });
});
