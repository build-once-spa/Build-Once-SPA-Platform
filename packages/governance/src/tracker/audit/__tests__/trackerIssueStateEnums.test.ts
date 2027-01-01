import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTrackerIssueState, TRACKER_ISSUE_STATE } from '../trackerIssueStateEnums.ts';

describe('TRACKER_ISSUE_STATE', () => {
  it('freezes OPEN/CLOSED states and validates via isTrackerIssueState', () => {
    assert.equal(Object.isFrozen(TRACKER_ISSUE_STATE), true);
    assert.equal(isTrackerIssueState(TRACKER_ISSUE_STATE.OPEN), true);
    assert.equal(isTrackerIssueState(TRACKER_ISSUE_STATE.CLOSED), true);
    assert.equal(isTrackerIssueState('open'), false);
    assert.equal(isTrackerIssueState('MERGED'), false);
    assert.equal(isTrackerIssueState(null), false);
  });
});
