import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createErr,
  createOk,
  formatContextFindings,
  getOptionalFlag,
} from '../contextControllerHelpers.ts';

describe('agentic cli contextControllerHelpers', () => {
  it('extracts trimmed string flags and builds uniform CLI responses', () => {
    assert.equal(getOptionalFlag({ root: '  /tmp  ', empty: '   ', bool: true }, 'root'), '/tmp');
    assert.equal(getOptionalFlag({ empty: '   ', bool: true }, 'empty'), undefined);
    assert.equal(getOptionalFlag({ bool: true }, 'bool'), undefined);

    const ok = createOk('Done', { count: 1 }, 'raw');
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.rawText, 'raw');

    const err = createErr('Bad', 400, 2, { detail: 'x' });
    assert.equal(err.body.type, 'USAGE_ERROR');
    assert.equal(err.exitCode, 2);

    assert.equal(formatContextFindings([]), 'context check: 0 findings, 0 drift.');
    assert.match(formatContextFindings([{ severity: 'error', code: 'DRIFT', path: 'AGENTS.md', message: 'stale' }]), /ERROR DRIFT AGENTS\.md: stale/);
  });
});
