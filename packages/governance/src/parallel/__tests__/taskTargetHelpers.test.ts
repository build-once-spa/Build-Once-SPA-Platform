import assert from 'node:assert/strict';
import test from 'node:test';
import { assertExecutable, buildNpmInvocation } from '../taskTargetHelpers.ts';

test('buildNpmInvocation and assertExecutable validate task targets', () => {
  const inv = buildNpmInvocation('test');
  assert.ok(inv.args.includes('test'));
  assert.ok(assertExecutable('/tmp/definitely-missing-exec-12345', 'missing') !== null);
});
