import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { LINT_RULE_MERGERS } from '../mergeLintRulePolicies.ts';

test('LINT_RULE_MERGERS merges optional rule overrides onto defaults', () => {
  const merged = LINT_RULE_MERGERS.mergeUxFloorConfig(DEFAULT_LINT_CONFIG.uxFloor, { mode: 'enforce', minBaseFontSizePx: 18 });
  assert.equal(merged.mode, 'enforce');
  assert.equal(merged.minBaseFontSizePx, 18);
});
