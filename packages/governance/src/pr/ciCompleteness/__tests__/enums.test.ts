import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CI_COMPLETENESS_CLI_FLAG,
  CI_COMPLETENESS_VALIDATOR_ID,
} from '#config/defaults/ciCompletenessCliDefaults.ts';
import {
  CHECK_RUN_CONCLUSION,
  CHECK_RUN_STATUS,
  isCheckRunConclusion,
  isCheckRunStatus,
} from '../checkRunEnums.ts';
import { CI_COMPLETENESS_STATE, isCiCompletenessState } from '../enums.ts';

describe('pr/ciCompleteness/enums', () => {
  it('freezes all closed-world enum objects and validates runtime guards', () => {
    assert.equal(Object.isFrozen(CI_COMPLETENESS_STATE), true);
    assert.equal(Object.isFrozen(CHECK_RUN_STATUS), true);
    assert.equal(Object.isFrozen(CHECK_RUN_CONCLUSION), true);
    assert.equal(Object.isFrozen(CI_COMPLETENESS_CLI_FLAG), true);
    assert.equal(CI_COMPLETENESS_VALIDATOR_ID, 'ci-completeness');

    assert.equal(isCiCompletenessState(CI_COMPLETENESS_STATE.COMPLETE_PASS), true);
    assert.equal(isCiCompletenessState(CI_COMPLETENESS_STATE.SHA_MISMATCH), true);
    assert.equal(isCiCompletenessState('BOGUS'), false);
    assert.equal(isCiCompletenessState(null), false);

    assert.equal(isCheckRunStatus(CHECK_RUN_STATUS.QUEUED), true);
    assert.equal(isCheckRunStatus(CHECK_RUN_STATUS.IN_PROGRESS), true);
    assert.equal(isCheckRunStatus(CHECK_RUN_STATUS.COMPLETED), true);
    assert.equal(isCheckRunStatus('queued'), false);

    assert.equal(isCheckRunConclusion(CHECK_RUN_CONCLUSION.SUCCESS), true);
    assert.equal(isCheckRunConclusion(CHECK_RUN_CONCLUSION.ACTION_REQUIRED), true);
    assert.equal(isCheckRunConclusion('UNKNOWN'), false);
  });
});
