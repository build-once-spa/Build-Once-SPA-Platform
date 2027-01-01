import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  K8S_NAMESPACE_PHASE,
  REAPER_DECISION_ACTION,
  isK8sNamespacePhase,
  isReaperDecisionAction,
} from '../reaperEnums.ts';

describe('reaper enums', () => {
  it('exports frozen K8S_NAMESPACE_PHASE enum and isK8sNamespacePhase guard', () => {
    assert.equal(Object.isFrozen(K8S_NAMESPACE_PHASE), true);
    for (const value of Object.values(K8S_NAMESPACE_PHASE)) {
      assert.equal(isK8sNamespacePhase(value), true);
    }
    assert.equal(isK8sNamespacePhase('Pending'), false);
    assert.equal(isK8sNamespacePhase(null), false);
  });

  it('exports frozen REAPER_DECISION_ACTION enum and isReaperDecisionAction guard', () => {
    assert.equal(Object.isFrozen(REAPER_DECISION_ACTION), true);
    for (const value of Object.values(REAPER_DECISION_ACTION)) {
      assert.equal(isReaperDecisionAction(value), true);
    }
    assert.equal(isReaperDecisionAction('skipped-unknown'), false);
    assert.equal(isReaperDecisionAction(false), false);
  });
});
