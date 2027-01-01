import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  K8S_SSA_APPLY_STATUS,
  SSA_EXECUTION_PHASE,
  isK8sSsaApplyStatus,
  isSsaExecutionPhase,
} from '../ssaEnums.ts';

describe('ssa enums', () => {
  it('exports frozen K8S_SSA_APPLY_STATUS enum and isK8sSsaApplyStatus guard', () => {
    assert.equal(Object.isFrozen(K8S_SSA_APPLY_STATUS), true);
    for (const value of Object.values(K8S_SSA_APPLY_STATUS)) {
      assert.equal(isK8sSsaApplyStatus(value), true);
    }
    assert.equal(isK8sSsaApplyStatus('pending'), false);
    assert.equal(isK8sSsaApplyStatus(undefined), false);
  });

  it('exports frozen SSA_EXECUTION_PHASE enum and isSsaExecutionPhase guard', () => {
    assert.equal(Object.isFrozen(SSA_EXECUTION_PHASE), true);
    for (const value of Object.values(SSA_EXECUTION_PHASE)) {
      assert.equal(isSsaExecutionPhase(value), true);
    }
    assert.equal(isSsaExecutionPhase('rollback'), false);
    assert.equal(isSsaExecutionPhase(123), false);
  });
});
