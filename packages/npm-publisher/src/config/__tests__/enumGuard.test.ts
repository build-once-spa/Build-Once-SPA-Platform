import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEnumGuard } from '../enumGuard.ts';

describe('createEnumGuard', () => {
  it('accepts members of a frozen enum object and rejects non-members', () => {
    const SAMPLE = Object.freeze({ A: 'a', B: 'b' } as const);
    const isSample = createEnumGuard(SAMPLE);
    assert.equal(isSample('a'), true);
    assert.equal(isSample('b'), true);
    assert.equal(isSample('c'), false);
    assert.equal(isSample(null), false);
    assert.equal(isSample(123), false);
  });
});
