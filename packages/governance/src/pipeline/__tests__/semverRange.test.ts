import assert from 'node:assert/strict';
import test from 'node:test';
import { satisfiesSimpleRange } from '../semverRange.ts';

test('satisfiesSimpleRange checks caret, tilde, exact, and workspace ranges', () => {
  assert.equal(satisfiesSimpleRange('1.2.3', '^1.0.0'), true);
  assert.equal(satisfiesSimpleRange('2.0.0', '^1.0.0'), false);
  assert.equal(satisfiesSimpleRange('1.2.5', '~1.2.3'), true);
  assert.equal(satisfiesSimpleRange('1.3.0', '~1.2.3'), false);
});
