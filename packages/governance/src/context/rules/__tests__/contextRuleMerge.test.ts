import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextFinding, ContextRuleRecord } from '#context/types.ts';
import { applyRulePatches, parseRuleRecord } from '../contextRuleMerge.ts';

describe('contextRuleMerge', () => {
  it('validates rule records and applies add, override, and disable patches', () => {
    const findings: ContextFinding[] = [];
    assert.equal(parseRuleRecord({ id: 'bad' }, 'r.json', findings), null);
    assert.equal(findings[0]?.code, 'rule-invalid-field');

    const base = parseRuleRecord({
      id: 'R-1', scope: 'global', tier: 'MUST', title: 'Base',
      cues: ['ALWAYS'], module: 'm', anchor: 'a',
    }, 'r.json', findings);
    assert.ok(base);

    const map = new Map<string, ContextRuleRecord>([[base.id, base]]);
    applyRulePatches(map, [
      {
        op: 'add', rule: {
          id: 'R-2',
          scope: 'workspace',
          tier: 'SHOULD',
          title: 'Added',
          cues: ['DOCS'],
          module: 'm',
          anchor: 'a2',
        }
      },
      { op: 'override', id: 'R-1', changes: { title: 'Updated Base' } },
      { op: 'disable', id: 'R-2' },
      { op: 'disable', id: 'NOPE' },
    ], findings);

    assert.equal(map.get('R-1')?.title, 'Updated Base');
    assert.equal(map.has('R-2'), false);
    assert.ok(findings.some((f) => f.code === 'rule-patch-unknown'));
  });
});
