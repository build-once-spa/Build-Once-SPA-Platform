import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { satisfiesSemverRange } from '../semverRange.ts';

describe('semverRange', () => {
  it('evaluates caret, tilde, gte, exact, and workspace ranges accurately', () => {
    assert.equal(satisfiesSemverRange('0.2.1', '^0.2.1'), true);
    assert.equal(satisfiesSemverRange('0.3.0', '^0.2.1'), false);
    assert.equal(satisfiesSemverRange('0.2.1', '^0.3.0'), false);
    assert.equal(satisfiesSemverRange('0.3.2', '^0.3.0'), true);
    assert.equal(satisfiesSemverRange('1.4.0', '^1.2.0'), true);
    assert.equal(satisfiesSemverRange('2.0.0', '^1.2.0'), false);
    assert.equal(satisfiesSemverRange('1.2.5', '~1.2.3'), true);
    assert.equal(satisfiesSemverRange('1.3.0', '~1.2.3'), false);
    assert.equal(satisfiesSemverRange('0.3.0', '>=0.3.0'), true);
    assert.equal(satisfiesSemverRange('0.3.0', '0.3.0'), true);
    assert.equal(satisfiesSemverRange('0.3.1', '0.3.0'), false);
    assert.equal(satisfiesSemverRange('0.3.0', 'workspace:*'), true);
    assert.equal(satisfiesSemverRange('0.3.0', '*'), true);
    assert.equal(satisfiesSemverRange('invalid', '^0.3.0'), false);
  });
});
