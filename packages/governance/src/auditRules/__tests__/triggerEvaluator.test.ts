import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_AUDIT_RULES_THRESHOLDS } from '#auditRules/defaults.ts';
import { evaluateAuditTriggers } from '#auditRules/triggerEvaluator.ts';

describe('evaluateAuditTriggers', () => {
  it('marks triggers as fired when budgets are exceeded', () => {
    const triggers = evaluateAuditTriggers({
      thresholds: DEFAULT_AUDIT_RULES_THRESHOLDS,
      activeCount: 130,
      totalRubricWords: 500,
      maxSingleRubricWords: 50,
      oversizedRuleIds: [],
      manifestBytes: 1000,
      updatesSinceLastAudit: 0,
      missingExamplesRefRuleIds: [],
      overlapRuleIds: [],
      overlapCount: 0,
    });

    const activeTrigger = triggers.find((t) => t.id === 'active-rules-budget');
    assert.equal(activeTrigger?.triggered, true);
    assert.equal(triggers.find((t) => t.id === 'total-rubric-words')?.triggered, false);
  });
});
