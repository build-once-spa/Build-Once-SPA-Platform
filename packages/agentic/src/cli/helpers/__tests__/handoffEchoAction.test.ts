import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { handleHandoffVerifyEcho } from '../handoffEchoAction.ts';

describe('agentic cli helpers handoffEchoAction', () => {
  it('verifies CONTEXT_ECHO digests and handles missing or mismatched digests', () => {
    assert.equal(handleHandoffVerifyEcho('CONTEXT_ECHO: abcdef123456', undefined, false, false).statusCode, 400);
    assert.equal(handleHandoffVerifyEcho('CONTEXT_ECHO: abcdef123456', '000000000000', false, true).statusCode, 422);
    const ok = handleHandoffVerifyEcho('CONTEXT_ECHO: abcdef123456', 'abcdef123456', false, true);
    assert.equal(ok.statusCode, 200);
    assert.match(ok.rawText ?? '', /^PASS /);
  });
});
