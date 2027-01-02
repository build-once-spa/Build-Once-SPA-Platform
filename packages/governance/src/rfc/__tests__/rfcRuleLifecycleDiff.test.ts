import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FALLBACK_RFC_MANIFEST } from '../rfcFallbackManifest.ts';
import {
  buildRfcRuleMigrationMap,
  collectLifecycleMetadataErrors,
  diffRfcManifests,
  isNonEmptyString,
} from '../rfcRuleLifecycleDiff.ts';

describe('rfcRuleLifecycleDiff', () => {
  it('validates metadata dates, builds migration maps, and diffs manifest versions', () => {
    assert.equal(isNonEmptyString(' ok '), true);
    assert.equal(isNonEmptyString('  '), false);

    const errs = collectLifecycleMetadataErrors('Alias', 'A1', {
      since: 'v1',
      reason: 'r',
      owner: 'o',
      expiresAt: '2020-01-01',
    }, new Date('2026-01-01'));
    assert.match(errs[0] ?? '', /expired on 2020-01-01/);

    const m1 = {
      ...FALLBACK_RFC_MANIFEST,
      version: 'v1.0',
      ruleAliases: [{
        id: 'OLD-1',
        canonicalId: 'RFC-001-TS-NO-ANY',
        since: 'v0.9',
        retiredIn: 'v1.0',
        reason: 'r',
        owner: 'o',
      }],
    };
    const firstRule = FALLBACK_RFC_MANIFEST.rules[0];
    assert.ok(firstRule);
    const m2 = {
      ...FALLBACK_RFC_MANIFEST,
      version: 'v2.0',
      rules: [{ ...firstRule, weight: 20 }],
      ruleAliases: [],
    };

    assert.equal(buildRfcRuleMigrationMap(m1).length, 1);
    const diff = diffRfcManifests(m1, m2);
    assert.equal(diff.changedRules[0]?.id, firstRule.id);
    assert.equal(diff.removedAliases.length, 1);
    assert.equal(diff.removedRuleIds.length, 2);
  });
});
