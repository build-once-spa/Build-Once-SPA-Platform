import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  OPERATIONAL_CHECKLIST_CODE,
  OPERATIONAL_CHECKLIST_FLOOR_ID,
  UNIVERSAL_FLOOR_ITEMS,
  formatOperationalChecklistLines,
} from '../operationalChecklistRules.ts';

describe('operationalChecklistRules', () => {
  it('exposes frozen closed-world floor IDs and checklist finding codes', () => {
    assert.equal(Object.isFrozen(OPERATIONAL_CHECKLIST_FLOOR_ID), true);
    assert.equal(Object.isFrozen(OPERATIONAL_CHECKLIST_CODE), true);
    assert.deepEqual(
      UNIVERSAL_FLOOR_ITEMS.map((item) => item.id),
      [
        OPERATIONAL_CHECKLIST_FLOOR_ID.ROLLBACK,
        OPERATIONAL_CHECKLIST_FLOOR_ID.COMPATIBILITY,
        OPERATIONAL_CHECKLIST_FLOOR_ID.MONITORING,
        OPERATIONAL_CHECKLIST_FLOOR_ID.SAFETY,
      ],
    );
  });

  it('formats operational checklist items as Markdown task-list lines', () => {
    const lines = formatOperationalChecklistLines(UNIVERSAL_FLOOR_ITEMS);
    assert.equal(lines.length, UNIVERSAL_FLOOR_ITEMS.length);
    for (const line of lines) {
      assert.match(line, /^- \[ \] \*\*[^*]+:\*\* /);
    }
  });
});
