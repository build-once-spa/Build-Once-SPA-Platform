import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BACKLOG_ISSUE_STATE, isBacklogIssueState } from '../auditIssueStateEnums.ts';

describe('backlog/auditIssueStateEnums', () => {
  it('freezes OPEN/CLOSED states and validates via isBacklogIssueState', () => {
    assert.equal(Object.isFrozen(BACKLOG_ISSUE_STATE), true);
    assert.equal(isBacklogIssueState(BACKLOG_ISSUE_STATE.OPEN), true);
    assert.equal(isBacklogIssueState(BACKLOG_ISSUE_STATE.CLOSED), true);
    assert.equal(isBacklogIssueState('open'), false);
    assert.equal(isBacklogIssueState(null), false);
  });
});
