import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CLI_USAGE_TEXT,
  createFailedResponse,
  createSuccessfulResponse,
} from '../responses.ts';

describe('deploy-cli constants responses', () => {
  it('builds uniform success and error envelopes and exports usage help text', () => {
    assert.ok(CLI_USAGE_TEXT.includes('build-once-spa'));
    const ok = createSuccessfulResponse('Done', { x: 1 }, 201);
    assert.equal(ok.ok, true);
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.body.type, 'OK');

    const fail = createFailedResponse('BadRequest', 'Missing flag', 400);
    assert.equal(fail.ok, false);
    assert.equal(fail.statusCode, 400);
    assert.equal(fail.body.type, 'BadRequest');
    assert.equal(fail.body.cause, undefined);

    const rootCause = new Error('ENOENT: missing config', { cause: new Error('disk offline') });
    const failWithCause = createFailedResponse('ConfigError', 'Load failed', 400, rootCause);
    assert.equal(failWithCause.body.cause, 'ENOENT: missing config (cause: disk offline)');
  });
});
