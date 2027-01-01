import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RFC_RULE_TIER } from '../rfcRuleTierEnums.ts';
import { createRfcFinding, createRfcFindingFromRule } from '../rfcFindingFactory.ts';
import type { RfcRuleSpec } from '#rfc/types/score.ts';

const SAMPLE_RULE: RfcRuleSpec = {
  id: 'RFC-001-MODULARITY-CEILING',
  rfc: 'RFC-001',
  section: '§2.1',
  title: 'Modularity Ceiling',
  docUrl: 'https://example.test/rfc-001',
  tier: RFC_RULE_TIER.MUST,
  weight: 15,
  appliesTo: ['**/*.ts'],
  engine: 'file-metric',
  why: 'Keep files small and focused.',
  fixSuggestion: 'Split into smaller cohesive modules.',
};

describe('rfcFindingFactory', () => {
  it('createRfcFinding constructs the canonical 13-key shape and optional exampleRemediation', () => {
    const basic = createRfcFinding({
      ruleId: 'R1',
      rfc: 'RFC-001',
      section: '§1',
      tier: RFC_RULE_TIER.SHOULD,
      engine: 'pattern',
      blocking: false,
      file: 'src/a.ts',
      line: 4,
      message: 'msg',
      why: 'why',
      fixSuggestion: 'fix',
      docUrl: 'https://example.test',
      penalty: 5,
    });

    assert.equal(Object.keys(basic).length, 13);
    assert.equal('exampleRemediation' in basic, false);

    const withExample = createRfcFinding({
      ...basic,
      exampleRemediation: { examplesRef: 'RFC-001#ex1', badSnippet: 'bad', goodSnippet: 'good' },
    });
    assert.equal(withExample.exampleRemediation?.examplesRef, 'RFC-001#ex1');
  });

  it('createRfcFindingFromRule derives defaults from rule and respects overrides', () => {
    const blockingFinding = createRfcFindingFromRule({
      rule: SAMPLE_RULE,
      file: 'src/big.ts',
      line: 151,
      message: 'Too long',
      warnOnly: false,
    });

    assert.equal(blockingFinding.ruleId, SAMPLE_RULE.id);
    assert.equal(blockingFinding.blocking, true);
    assert.equal(blockingFinding.penalty, 15);
    assert.equal(blockingFinding.engine, 'file-metric');

    const advisoryFinding = createRfcFindingFromRule({
      rule: SAMPLE_RULE,
      file: 'src/big.ts',
      line: 10,
      message: 'Advisory',
      warnOnly: false,
      engine: 'semantic',
      tier: RFC_RULE_TIER.SHOULD,
      blocking: false,
      penalty: 0,
      fixSuggestion: 'Custom fix',
    });

    assert.equal(advisoryFinding.engine, 'semantic');
    assert.equal(advisoryFinding.tier, RFC_RULE_TIER.SHOULD);
    assert.equal(advisoryFinding.blocking, false);
    assert.equal(advisoryFinding.penalty, 0);
    assert.equal(advisoryFinding.fixSuggestion, 'Custom fix');
  });
});
