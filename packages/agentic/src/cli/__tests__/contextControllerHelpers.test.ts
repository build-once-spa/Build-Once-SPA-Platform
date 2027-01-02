import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CLI_FILTER_SCOPES,
  CLI_RESPONSE_TYPES,
  createCliError,
  createCliOk,
  createCliUsageError,
  createErr,
  createOk,
  formatContextFindings,
  getOptionalFlag,
  isCliFilterScope,
  isCliResponseType,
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
    assert.equal(err.body.type, CLI_RESPONSE_TYPES.USAGE_ERROR);
    assert.equal(err.exitCode, 2);

    assert.equal(formatContextFindings([]), 'context check: 0 findings, 0 drift.');
    assert.match(formatContextFindings([{
      severity: 'error',
      code: 'DRIFT',
      path: 'AGENTS.md',
      message: 'stale',
    }]), /ERROR DRIFT AGENTS\.md: stale/);
  });

  it('exposes frozen CLI response/filter enums, runtime guards, and envelope builders', () => {
    assert.equal(Object.isFrozen(CLI_RESPONSE_TYPES), true);
    assert.equal(Object.isFrozen(CLI_FILTER_SCOPES), true);
    assert.equal(isCliResponseType('OK'), true);
    assert.equal(isCliResponseType('USAGE_ERROR'), true);
    assert.equal(isCliResponseType('NOT_A_CODE'), false);
    assert.equal(isCliFilterScope('all'), true);
    assert.equal(isCliFilterScope('single'), false);

    const okEnv = createCliOk('Passed', { items: [1] }, { exitCode: 0, rawText: 'ok' });
    assert.deepEqual(okEnv, {
      statusCode: 200,
      ok: true,
      exitCode: 0,
      rawText: 'ok',
      body: {
        code: 200,
        type: 'OK',
        message: 'Passed',
        data: { items: [1] },
      },
    });

    const usage = createCliUsageError('Missing flag');
    assert.deepEqual(usage, {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: 'Missing flag' },
    });

    const customErr = createCliError(CLI_RESPONSE_TYPES.EVAL_FAILED, 'Failed', {
      statusCode: 422,
      exitCode: 1,
      data: { n: 2 },
    });
    assert.deepEqual(customErr, {
      statusCode: 422,
      ok: false,
      exitCode: 1,
      body: {
        code: 422,
        type: 'EVAL_FAILED',
        message: 'Failed',
        data: { n: 2 },
      },
    });
  });
});
