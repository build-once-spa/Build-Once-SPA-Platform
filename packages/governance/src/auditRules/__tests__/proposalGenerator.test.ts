import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildHumanGuardedProposal, countWords } from '#auditRules/proposalGenerator.ts';
import { DEFAULT_AUDIT_RULES_THRESHOLDS } from '#auditRules/defaults.ts';
import type { RfcRuleSpec } from '#rfc/types/score.ts';

const makeRule = (overrides: Partial<RfcRuleSpec> & { id: string }): RfcRuleSpec => ({
  rfc: 'RFC-001',
  section: '§1.1',
  title: `Rule ${overrides.id}`,
  docUrl: 'https://example.com/rfc-001',
  tier: 'MUST',
  weight: 10,
  appliesTo: ['**/*.ts'],
  engine: 'ast',
  why: 'Maintain deterministic code quality.',
  fixSuggestion: 'Refactor to comply.',
  examplesRef: `examples/${overrides.id}.md`,
  ...overrides,
});

describe('proposalGenerator', () => {
  it('trims oversized rubrics while preserving examplesRef and marking humanGuarded', () => {
    const longRubric = Array.from({ length: 15 }, (_, i) => `word${i}`).join(' ');
    const proposal = buildHumanGuardedProposal({
      manifestVersion: 'v2.63',
      manifestPath: 'rules/rfc-manifest.json',
      activeRules: [makeRule({ id: 'R1', rubric: longRubric })],
      triggers: [],
      overlapClusters: [],
      thresholds: { ...DEFAULT_AUDIT_RULES_THRESHOLDS, maxSingleRubricWords: 10 },
    });

    assert.equal(proposal.humanGuarded, true);
    assert.equal(proposal.autoMergeAllowed, false);
    assert.equal(proposal.rubricTrims.length, 1);
    assert.ok(countWords(proposal.rubricTrims[0]?.trimmedRubric) <= 10);
    assert.equal(proposal.rubricTrims[0]?.examplesRefPreserved, true);
    assert.equal(proposal.examplesRefIntegrityOk, true);
  });
});
