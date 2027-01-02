import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDelegationEnvelope, mapHarnessToHandoffAlias } from '#agentic/subagents/delegationEnvelope';
import { validateSubagentsConfig } from '#agentic/subagents/subagentConfig';

describe('subagents/delegationEnvelope (#138 Slice 2)', () => {
  it('maps harness IDs and builds a secret-redacted envelope with deterministic digest', () => {
    assert.equal(mapHarnessToHandoffAlias('claude'), 'claude-code');
    assert.equal(mapHarnessToHandoffAlias('agy'), 'agy');

    const validation = validateSubagentsConfig({
      auditor: {
        description: 'Read-only auditor',
        taskClass: 'read-only-audit',
        skills: ['rfc-001-audit'],
      },
    });
    const spec = validation.subagents[0];
    assert.ok(spec);

    const envA = buildDelegationEnvelope({
      parentSessionId: 'p-1',
      spec,
      harness: 'opencode',
      depth: 1,
      objective: 'Inspect repo with sk-1234567890abcdef1234',
      workspace: '/tmp/repo',
      constraints: ['Read-only'],
      changedPaths: ['src/index.ts'],
      acceptanceChecks: ['npm run lint'],
    });

    assert.equal(envA.version, 'delegation-envelope.v1');
    assert.equal(envA.objective.includes('sk-1234567890'), false);
    assert.equal(envA.objective.includes('[REDACTED_TOKEN]'), true);
    assert.equal(envA.contextEchoDigest.length, 12);
  });
});
