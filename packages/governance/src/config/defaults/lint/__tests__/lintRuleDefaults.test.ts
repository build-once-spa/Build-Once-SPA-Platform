import assert from 'node:assert/strict';
import test from 'node:test';
import { LINT_RULE_DEFAULTS } from '../lintRuleDefaults.ts';

test('LINT_RULE_DEFAULTS exposes frozen default rule pack configurations', () => {
  assert.equal(LINT_RULE_DEFAULTS.DEFAULT_UX_FLOOR_CONFIG.minBaseFontSizePx, 16);
  assert.equal(LINT_RULE_DEFAULTS.DEFAULT_REGEX_DISCIPLINE_CONFIG.statefulMode, 'error');
});
