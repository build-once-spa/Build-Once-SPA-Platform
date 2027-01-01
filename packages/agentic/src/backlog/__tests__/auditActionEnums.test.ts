import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BACKFILL_ACTION_KIND,
  BACKLOG_AUDIT_SEVERITY,
  isBackfillActionKind,
  isBacklogAuditSeverity,
} from '../auditActionEnums.ts';

describe('backlog/auditActionEnums', () => {
  it('freezes severity and backfill action enums and validates via guards', () => {
    assert.equal(Object.isFrozen(BACKLOG_AUDIT_SEVERITY), true);
    assert.equal(Object.isFrozen(BACKFILL_ACTION_KIND), true);

    assert.equal(isBacklogAuditSeverity(BACKLOG_AUDIT_SEVERITY.ERROR), true);
    assert.equal(isBacklogAuditSeverity(BACKLOG_AUDIT_SEVERITY.WARN), true);
    assert.equal(isBacklogAuditSeverity('critical'), false);

    assert.equal(isBackfillActionKind(BACKFILL_ACTION_KIND.ADD_TO_BOARD), true);
    assert.equal(isBackfillActionKind(BACKFILL_ACTION_KIND.SET_PRIORITY_SCORE), true);
    assert.equal(isBackfillActionKind(BACKFILL_ACTION_KIND.FLAG_MISSING_METRICS), true);
    assert.equal(isBackfillActionKind(BACKFILL_ACTION_KIND.FLAG_ASSIGNMENT), true);
    assert.equal(isBackfillActionKind('delete-issue'), false);
  });
});
