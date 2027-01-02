import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateNonAstRuleOnFile } from '../rfcRuleEvaluator.ts';
import { isRfcRuleTier, RFC_RULE_TIER } from '../score/rfcRuleTierEnums.ts';
import type { RfcRuleSpec } from '../types/score.ts';

describe('evaluateNonAstRuleOnFile', () => {
  const baseRule: Omit<RfcRuleSpec, 'id' | 'engine'> = {
    rfc: 'RFC-001',
    section: '§10.4',
    title: 'Limit rule',
    docUrl: 'https://example.test/doc',
    tier: 'MUST',
    weight: 10,
    appliesTo: ['src/**'],
    why: 'Keep bounded.',
    fixSuggestion: 'Split file.',
  };

  it('evaluates max-loc, max-words, and pattern rules with rfc-allow line exemptions', () => {
    const locRule: RfcRuleSpec = {
      ...baseRule,
      id: 'LOC-1',
      engine: 'file-metric',
      metric: 'max-loc',
      threshold: 2,
    };
    assert.equal(evaluateNonAstRuleOnFile(locRule, 'src/a.ts', '1\n2\n3', false).length, 1);
    assert.equal(evaluateNonAstRuleOnFile(locRule, 'other/a.ts', '1\n2\n3', false).length, 0);

    const wordsRule: RfcRuleSpec = {
      ...baseRule,
      id: 'WORDS-1',
      engine: 'file-metric',
      metric: 'max-words',
      threshold: 2,
    };
    assert.equal(evaluateNonAstRuleOnFile(wordsRule, 'src/a.md', 'one two three', true)[0]?.blocking, false);

    const patRule: RfcRuleSpec = {
      ...baseRule,
      id: 'PAT-1',
      engine: 'pattern',
      pattern: 'eval\\(',
    };
    const code = '// rfc-allow PAT-1: safe test fixture\neval("1");\neval("2");\n';
    const hits = evaluateNonAstRuleOnFile(patRule, 'src/a.ts', code, false);
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.line, 3);
  });

  it('freezes RFC_RULE_TIER and validates members via isRfcRuleTier', () => {
    assert.equal(Object.isFrozen(RFC_RULE_TIER), true);
    assert.equal(isRfcRuleTier(RFC_RULE_TIER.MUST), true);
    assert.equal(isRfcRuleTier(RFC_RULE_TIER.SHOULD), true);
    assert.equal(isRfcRuleTier(RFC_RULE_TIER.MAY), true);
    assert.equal(isRfcRuleTier('must'), false);
    assert.equal(isRfcRuleTier('REQUIRED'), false);
    assert.equal(isRfcRuleTier(null), false);
  });
});
