import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CHECK_RUN_CONCLUSION,
  CHECK_RUN_STATUS,
  isCheckRunConclusion,
  isCheckRunStatus,
} from '../checkRunEnums.ts';

describe('pr/ciCompleteness/checkRunEnums', () => {
  it('freezes check-run status and conclusion enums and validates guards', () => {
    assert.equal(Object.isFrozen(CHECK_RUN_STATUS), true);
    assert.equal(Object.isFrozen(CHECK_RUN_CONCLUSION), true);
    assert.equal(isCheckRunStatus(CHECK_RUN_STATUS.COMPLETED), true);
    assert.equal(isCheckRunStatus('completed'), false);
    assert.equal(isCheckRunConclusion(CHECK_RUN_CONCLUSION.SUCCESS), true);
    assert.equal(isCheckRunConclusion('invalid'), false);
  });
});
