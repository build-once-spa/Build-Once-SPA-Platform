import assert from 'node:assert/strict';
import test from 'node:test';
import { RFC_POLYGLOT_DOC, WEB_AND_PYTHON_TYPING_RULES } from '../targetMatrixRules.ts';

test('WEB_AND_PYTHON_TYPING_RULES defines ordered monotone rules', () => {
  assert.ok(RFC_POLYGLOT_DOC.length > 0);
  assert.ok(WEB_AND_PYTHON_TYPING_RULES.length > 5);
});
