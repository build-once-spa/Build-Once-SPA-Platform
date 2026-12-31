import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovFailure, createGovSuccess, GOVERNANCE_CLI_USAGE } from '../responses.ts';

describe('responses', () => {
  it('builds uniform success and failure response envelopes and exposes CLI usage text', () => {
    assert.match(GOVERNANCE_CLI_USAGE, /build-once-gov <command>/);

    const ok = createGovSuccess('Done', { count: 2 }, 201, 'DONE');
    assert.equal(ok.ok, true);
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.rawText, 'DONE');
    assert.deepEqual(ok.body.data, { count: 2 });

    const err = createGovFailure('Bad Request', 'Missing flag', 400);
    assert.equal(err.ok, false);
    assert.equal(err.body.type, 'Bad Request');
    assert.equal(err.body.data, undefined);
    assert.equal(err.body.cause, undefined);

    const nestedErr = createGovFailure('LoadError', 'Failed to read manifest', 400, undefined, undefined, new Error('EACCES', { cause: new Error('permission denied') }));
    assert.equal(nestedErr.body.cause, 'EACCES (cause: permission denied)');
  });
});
