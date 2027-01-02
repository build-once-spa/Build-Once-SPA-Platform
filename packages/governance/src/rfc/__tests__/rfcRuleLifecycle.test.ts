import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FALLBACK_RFC_MANIFEST } from '../rfcFallbackManifest.ts';
import { resolveRfcRuleId, validateRfcRuleLifecycle } from '../rfcRuleLifecycle.ts';

describe('rfcRuleLifecycle', () => {
  it('validates healthy aliases/deprecations and resolves active, deprecated, and aliased IDs', () => {
    const baseRule = FALLBACK_RFC_MANIFEST.rules[0];
    assert.ok(baseRule);
    const depRule = {
      ...baseRule,
      id: 'RFC-001-DEP',
      lifecycle: 'deprecated' as const,
      deprecation: {
        since: 'v2.40',
        reason: 'Old',
        owner: 'team',
        supersededBy: baseRule.id,
      },
    };
    const manifest = {
      ...FALLBACK_RFC_MANIFEST,
      rules: [baseRule, depRule],
      ruleAliases: [{
        id: 'RFC-001-OLD',
        canonicalId: baseRule.id,
        since: 'v2.39',
        retiredIn: 'v2.40',
        reason: 'Moved',
        owner: 'team',
      }],
    };

    const validation = validateRfcRuleLifecycle(manifest, new Date('2026-01-01'));
    assert.equal(validation.ok, true);
    assert.deepEqual(validation.deprecatedRuleIds, ['RFC-001-DEP']);
    assert.equal(resolveRfcRuleId(manifest, 'RFC-001-OLD')?.canonicalId, baseRule.id);
    assert.equal(resolveRfcRuleId(manifest, 'RFC-001-DEP')?.deprecated, true);
    assert.equal(resolveRfcRuleId(manifest, 'UNKNOWN'), null);
  });
});
