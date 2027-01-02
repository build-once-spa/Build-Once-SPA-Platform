import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONTENT_TYPE, type ContentType, isContentType } from '../index.ts';

describe('@build-once-spa/contracts/http CONTENT_TYPE', () => {
  it('exposes frozen CONTENT_TYPE constants and validates values with isContentType', () => {
    assert.equal(Object.isFrozen(CONTENT_TYPE), true);

    const expected: Record<keyof typeof CONTENT_TYPE, ContentType> = {
      JSON: 'application/json',
      GITHUB_JSON: 'application/vnd.github+json',
    };

    assert.deepEqual(CONTENT_TYPE, expected);
    for (const mediaType of Object.values(CONTENT_TYPE)) {
      assert.equal(isContentType(mediaType), true);
    }
    assert.equal(isContentType('text/plain'), false);
    assert.equal(isContentType(42), false);
  });
});
