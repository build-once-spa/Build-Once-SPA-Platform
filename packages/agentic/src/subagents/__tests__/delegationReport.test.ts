import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDelegationEnvelope } from '#agentic/subagents/delegationEnvelope';
import { parseChildReportJson, validateDelegationChildReport } from '#agentic/subagents/delegationReport';
import { validateSubagentsConfig } from '#agentic/subagents/subagentConfig';

describe('subagents/delegationReport (#138 Slice 2)', () => {
  const validation = validateSubagentsConfig({
    verifier: { description: 'Runs tests', taskClass: 'code-and-unit-test' },
  });
  const spec = validation.subagents[0];
  assert.ok(spec);
  const envelope = buildDelegationEnvelope({
    parentSessionId: 'p-1',
    spec,
    harness: 'claude',
    depth: 1,
    objective: 'Run tests',
    workspace: '/tmp/repo',
  });

  it('parses fenced JSON and validates a compliant child report', () => {
    const parsed = parseChildReportJson([
      '```json',
      JSON.stringify({
        status: 'pass',
        summary: 'Passed for alice@example.com',
        evidence: ['npm test ok'],
        filesTouched: ['src/a.ts'],
        zone1Requested: false,
        followUps: [],
        provenance: {
          subagentId: 'verifier',
          harness: 'claude',
          modelId: 'claude-sonnet',
          taskClass: 'code-and-unit-test',
          contextEchoDigest: envelope.contextEchoDigest,
        },
      }),
      '```',
    ].join('\n'));

    const res = validateDelegationChildReport(parsed, envelope);
    assert.equal(res.ok, true);
    assert.equal(res.report?.summary, 'Passed for [REDACTED_EMAIL]');
  });

  it('rejects missing fields and Zone 1 requests', () => {
    const bad = validateDelegationChildReport({ status: 'pass' }, envelope);
    assert.equal(bad.ok, false);
    assert.equal(bad.code, 'INVALID_CHILD_REPORT');

    const z1 = validateDelegationChildReport(
      {
        status: 'blocked',
        summary: 'Need merge',
        evidence: [],
        filesTouched: [],
        zone1Requested: true,
        followUps: [],
        provenance: {
          subagentId: 'verifier',
          harness: 'claude',
          modelId: 'm1',
          taskClass: 'code-and-unit-test',
          contextEchoDigest: envelope.contextEchoDigest,
        },
      },
      envelope,
    );
    assert.equal(z1.ok, false);
    assert.equal(z1.code, 'ZONE_1_REQUEST_FORBIDDEN');
  });
});
