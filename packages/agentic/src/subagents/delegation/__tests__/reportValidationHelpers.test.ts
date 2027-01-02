import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isPlainObject, isReportStatus, readRedactedStringArray } from '../reportValidationHelpers.ts';

describe('reportValidationHelpers', () => {
  it('validates plain objects, report statuses, and redacted string arrays', () => {
    assert.equal(isPlainObject({ ok: true }), true);
    assert.equal(isPlainObject([]), false);
    assert.equal(isReportStatus('pass'), true);
    assert.equal(isReportStatus('unknown'), false);
    assert.deepEqual(readRedactedStringArray(['ok']), ['ok']);
    assert.equal(readRedactedStringArray([123]), null);
  });
});
