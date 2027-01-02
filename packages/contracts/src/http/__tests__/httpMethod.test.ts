import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HTTP_METHOD, type HttpMethod, isHttpMethod } from '../index.ts';

describe('@build-once-spa/contracts/http HTTP_METHOD', () => {
  it('exposes frozen HTTP_METHOD constants and validates values with isHttpMethod', () => {
    assert.equal(Object.isFrozen(HTTP_METHOD), true);

    const expected: Record<keyof typeof HTTP_METHOD, HttpMethod> = {
      GET: 'GET',
      POST: 'POST',
      PUT: 'PUT',
      PATCH: 'PATCH',
      DELETE: 'DELETE',
      HEAD: 'HEAD',
    };

    assert.deepEqual(HTTP_METHOD, expected);
    for (const method of Object.values(HTTP_METHOD)) {
      assert.equal(isHttpMethod(method), true);
    }
    assert.equal(isHttpMethod('OPTIONS'), false);
    assert.equal(isHttpMethod(null), false);
  });
});
