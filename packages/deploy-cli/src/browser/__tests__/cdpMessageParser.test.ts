import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractConsoleErrorText,
  extractExceptionMessage,
  extractFailedResponse,
  isConsoleErrorParams,
  parseCdpMessage,
} from '../cdpMessageParser.ts';

describe('deploy-cli cdpMessageParser', () => {
  it('parses CDP frames and extracts console errors, exceptions, and >=400 network responses', () => {
    assert.equal(parseCdpMessage('[]'), null);
    const parsed = parseCdpMessage(JSON.stringify({
      id: 7,
      result: { ok: true },
      error: { message: 'fail' },
    }));
    assert.equal(parsed?.id, 7);
    assert.equal(parsed?.errorMessage, 'fail');

    assert.equal(isConsoleErrorParams({ type: 'error' }), true);
    assert.equal(extractConsoleErrorText({ args: [{ value: 'bad' }, { description: 'detail' }] }), 'bad detail');
    assert.equal(extractExceptionMessage({ exceptionDetails: { exception: { description: 'TypeError: x' } } }), 'TypeError: x');
    assert.deepEqual(extractFailedResponse({ response: { status: 404, url: '/x.js' } }), { status: 404, url: '/x.js' });
    assert.equal(extractFailedResponse({ response: { status: 200, url: '/ok.js' } }), null);
  });
});
