import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatHookReport,
  getHookFlag,
  parseCountersOverride,
  parseNonNegHookFlag,
} from '../hooksControllerHelpers.ts';

describe('hooksControllerHelpers', () => {
  it('parses flags, overrides, and formats hook reports', () => {
    assert.equal(getHookFlag({ kind: ' pre-commit ' }, 'kind'), 'pre-commit');
    assert.equal(parseNonNegHookFlag({ tokens: '42' }, 'tokens'), 42);
    assert.deepEqual(parseCountersOverride({ tokens: '10', retries: '2' }), {
      tokens: 10,
      consecutiveRetries: 2,
    });

    const text = formatHookReport(
      {
        schemaVersion: '1.0',
        kind: 'pre-commit',
        ok: true,
        exitCode: 0,
        dimensions: [],
        findings: [],
      },
      true,
    );
    assert.match(text, /HOOKS pre-commit PASS/);
  });
});
