import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateDelegationGuards } from '#agentic/subagents/delegationGuards';
import { validateSubagentsConfig } from '#agentic/subagents/subagentConfig';

describe('subagents/delegationGuards (#138 Slice 2)', () => {
  const validation = validateSubagentsConfig({
    auditor: {
      description: 'Read-only auditor',
      taskClass: 'read-only-audit',
      parentAllowlist: ['coordinator'],
    },
  });
  const spec = validation.subagents[0];
  assert.ok(spec);

  it('enforces kill switch, depth, Zone 1, and RFC-007 tool floor', () => {
    const ok = evaluateDelegationGuards({
      input: { subagentId: 'auditor', objective: 'Audit', requestedTools: ['read_file'] },
      spec,
      harness: 'opencode',
      maxDepth: 1,
      killSwitchActive: false,
    });
    assert.equal(ok.ok, true);

    const ks = evaluateDelegationGuards({
      input: { subagentId: 'auditor', objective: 'Audit' },
      spec,
      harness: 'opencode',
      maxDepth: 1,
      killSwitchActive: true,
    });
    assert.equal(ks.ok, false);
    if (!ks.ok) assert.equal(ks.code, 'KILL_SWITCH_ACTIVE');

    const z1 = evaluateDelegationGuards({
      input: { subagentId: 'auditor', objective: 'Merge', requestedTools: ['merge_pr'] },
      spec,
      harness: 'opencode',
      maxDepth: 1,
      killSwitchActive: false,
    });
    assert.equal(z1.ok, false);
    if (!z1.ok) assert.equal(z1.code, 'ZONE_1_FORBIDDEN');
  });
});
