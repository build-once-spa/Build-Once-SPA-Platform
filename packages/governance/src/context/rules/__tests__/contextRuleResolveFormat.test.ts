import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextRuleRecord } from '#context/types.ts';
import {
  buildRuleResolveFailure,
  buildRuleResolveSuccess,
  extractAnchoredRuleText,
} from '../contextRuleResolveFormat.ts';

describe('contextRuleResolveFormat', () => {
  it('extracts anchored text and formats verbose/compact resolve outcomes', () => {
    const body = 'intro\n<!-- rule:sec-1 -->\nRule body line.\n<!-- rule:sec-2 -->\nNext.';
    assert.equal(extractAnchoredRuleText(body, 'sec-1'), 'Rule body line.');
    assert.equal(extractAnchoredRuleText(body, 'missing'), null);

    const rule: ContextRuleRecord = {
      id: 'R-1', scope: 'global', tier: 'MUST', title: 'Rule One',
      cues: ['ALWAYS'], module: 'core', anchor: 'sec-1',
    };
    const compact = buildRuleResolveSuccess('ALIAS-1', 'R-1', 'registry', 'core#sec-1', rule, 'Rule body line.', 'Deprecated alias', true);
    assert.equal(compact.exitCode, 0);
    assert.match(compact.rawText ?? '', /^RESOLVED ALIAS-1 -> R-1/);

    const verbose = buildRuleResolveSuccess('R-1', 'R-1', 'registry', 'core#sec-1', rule, 'Rule body line.', 'Note', false);
    assert.match(verbose.rawText ?? '', /Warning: Note/);

    const fail = buildRuleResolveFailure(404, 1, 'Not found');
    assert.equal(fail.ok, false);
    assert.equal(fail.exitCode, 1);
  });
});
