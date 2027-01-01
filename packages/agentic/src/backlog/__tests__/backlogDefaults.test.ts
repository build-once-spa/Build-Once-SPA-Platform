import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BACKLOG_ISSUE_STATE } from '../auditIssueStateEnums.ts';
import { BACKLOG_DEFAULTS } from '../backlogDefaults.ts';

describe('backlog/backlogDefaults', () => {
  it('freezes BACKLOG_DEFAULTS with expected OPEN state and similarity threshold', () => {
    assert.equal(Object.isFrozen(BACKLOG_DEFAULTS), true);
    assert.equal(BACKLOG_DEFAULTS.DEFAULT_ISSUE_STATE, BACKLOG_ISSUE_STATE.OPEN);
    assert.equal(BACKLOG_DEFAULTS.DUPLICATE_SIMILARITY_THRESHOLD, 0.6);
  });
});
