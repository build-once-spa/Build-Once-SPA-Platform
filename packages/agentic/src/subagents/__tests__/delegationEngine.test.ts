import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { readSessionTelemetryLedger } from '#agentic/observability/telemetryLedger';
import { delegateTask } from '#agentic/subagents/delegationEngine';
import { validateSubagentsConfig } from '#agentic/subagents/subagentConfig';
import type { ResolvedSubagentSpec } from '#agentic/subagents/types/config';

const makeSpecs = (): readonly ResolvedSubagentSpec[] => {
  const res = validateSubagentsConfig({
    auditor: {
      description: 'Read-only codebase auditor',
      taskClass: 'read-only-audit',
      role: 'mechanical',
      skills: ['rfc-001-audit'],
      parentAllowlist: ['coordinator'],
      handoff: { output: 'audit-report.v1' },
    },
    verifier: {
      description: 'Runs unit tests and lint',
      taskClass: 'code-and-unit-test',
      role: 'mechanical',
      skills: ['multi-repo-verify'],
    },
  });
  assert.equal(res.ok, true);
  return res.subagents;
};

describe('subagents/delegationEngine (#138 Slice 2)', () => {
  it('builds a compact handoff envelope and command in dry-run without calling executor', async () => {
    let called = false;
    const res = await delegateTask(
      {
        subagentId: 'auditor',
        objective: 'Audit src with token ghp_1234567890abcdef1234',
        harness: 'opencode',
        parentSessionId: 'parent-1',
        constraints: ['No edits'],
        changedPaths: ['packages/agentic/src/index.ts'],
        acceptanceChecks: ['npm run typecheck:only'],
        dryRun: true,
      },
      {
        rootDir: '/tmp/workspace-repo',
        subagents: makeSpecs(),
        executor: async () => {
          called = true;
          return { exitCode: 0, stdout: '{}', stderr: '' };
        },
      },
    );

    assert.equal(called, false);
    assert.equal(res.ok, true);
    assert.equal(res.dryRun, true);
    assert.ok(res.envelope);
    assert.equal(res.envelope.reportSchema, 'audit-report.v1');
    assert.equal(res.envelope.objective.includes('ghp_'), false);
    assert.equal(res.envelope.objective.includes('[REDACTED_TOKEN]'), true);
    assert.equal(res.envelope.contextEchoDigest.length, 12);
    assert.equal(res.launchCommand?.bin, 'opencode');
    assert.equal(res.telemetryRecord?.parentSessionId, 'parent-1');
  });

  it('validates child report, redacts secrets, and writes telemetry on live delegation', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-del-'));
    try {
      const ledgerPath = path.join(tmp, 'sessions.jsonl');
      const res = await delegateTask(
        {
          subagentId: 'verifier',
          objective: 'Run package tests',
          harness: 'claude',
          parentSessionId: 'parent-live-1',
          repo: 'build-once-spa-platform',
        },
        {
          rootDir: tmp,
          ledgerPath,
          subagents: makeSpecs(),
          executor: async (cmd) => {
            const match = /CONTEXT_ECHO:\s*([0-9a-f]{12})/.exec(cmd.prompt);
            return {
              exitCode: 0,
              stderr: '',
              stdout: JSON.stringify({
                status: 'pass',
                summary: 'All tests passed for user@example.com with sk-1234567890abcdef1234',
                evidence: ['10/10 passed'],
                filesTouched: ['packages/agentic/src/index.ts'],
                zone1Requested: false,
                followUps: [],
                provenance: {
                  subagentId: 'verifier',
                  harness: 'claude',
                  modelId: 'claude-sonnet',
                  taskClass: 'code-and-unit-test',
                  contextEchoDigest: match?.[1] ?? '',
                  durationMs: 42,
                },
              }),
            };
          },
        },
      );

      assert.equal(res.ok, true);
      assert.equal(res.report?.status, 'pass');
      assert.equal(res.report?.summary.includes('user@example.com'), false);
      assert.equal(res.report?.summary.includes('sk-1234567890'), false);
      assert.equal(res.report?.summary.includes('[REDACTED_EMAIL]'), true);
      assert.equal(res.report?.summary.includes('[REDACTED_TOKEN]'), true);

      const records = readSessionTelemetryLedger(ledgerPath);
      assert.equal(records.length, 1);
      assert.equal(records[0]?.parentSessionId, 'parent-live-1');
      assert.equal(records[0]?.taskClass, 'code-and-unit-test');
      assert.equal(records[0]?.toolId, 'delegate:claude');
      assert.equal(records[0]?.gateOutcomes['report'], 'pass');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('denies depth > 1, kill switch, Zone 1, unknown subagent, bad tool floor, and bad parent', async () => {
    const specs = makeSpecs();

    const depthDeny = await delegateTask({
      subagentId: 'verifier',
      objective: 'x',
      depth: 2,
      dryRun: true,
    }, { subagents: specs });
    assert.equal(depthDeny.ok, false);
    assert.equal(depthDeny.code, 'MAX_DEPTH_EXCEEDED');

    const killDeny = await delegateTask(
      { subagentId: 'verifier', objective: 'x', dryRun: true },
      { subagents: specs, env: { AGENTIC_KILL_SWITCH: '1' } },
    );
    assert.equal(killDeny.ok, false);
    assert.equal(killDeny.code, 'KILL_SWITCH_ACTIVE');

    const zone1Deny = await delegateTask(
      {
        subagentId: 'verifier',
        objective: 'x',
        zone1Requested: true,
        dryRun: true,
      },
      { subagents: specs },
    );
    assert.equal(zone1Deny.ok, false);
    assert.equal(zone1Deny.code, 'ZONE_1_FORBIDDEN');

    const unknownDeny = await delegateTask({
      subagentId: 'missing',
      objective: 'x',
      dryRun: true,
    }, { subagents: specs });
    assert.equal(unknownDeny.ok, false);
    assert.equal(unknownDeny.code, 'UNKNOWN_SUBAGENT');

    const floorDeny = await delegateTask(
      {
        subagentId: 'auditor',
        objective: 'x',
        requestedTools: ['write_file'],
        dryRun: true,
      },
      { subagents: specs },
    );
    assert.equal(floorDeny.ok, false);
    assert.equal(floorDeny.code, 'TOOL_FLOOR_DENIED');

    const parentDeny = await delegateTask(
      {
        subagentId: 'auditor',
        objective: 'x',
        parentSubagentId: 'rogue',
        dryRun: true,
      },
      { subagents: specs },
    );
    assert.equal(parentDeny.ok, false);
    assert.equal(parentDeny.code, 'PARENT_NOT_ALLOWED');
  });

  it('fails closed when child report requests Zone 1 or mismatches CONTEXT_ECHO', async () => {
    const specs = makeSpecs();
    const zone1Report = await delegateTask(
      { subagentId: 'verifier', objective: 'x' },
      {
        subagents: specs,
        recordTelemetry: false,
        executor: async (cmd) => {
          const match = /CONTEXT_ECHO:\s*([0-9a-f]{12})/.exec(cmd.prompt);
          return {
            exitCode: 0,
            stderr: '',
            stdout: JSON.stringify({
              status: 'pass',
              summary: 'Need merge',
              evidence: [],
              filesTouched: [],
              zone1Requested: true,
              followUps: [],
              provenance: {
                subagentId: 'verifier',
                harness: 'opencode',
                modelId: 'm1',
                taskClass: 'code-and-unit-test',
                contextEchoDigest: match?.[1] ?? '',
              },
            }),
          };
        },
      },
    );
    assert.equal(zone1Report.ok, false);
    assert.equal(zone1Report.code, 'ZONE_1_REQUEST_FORBIDDEN');

    const badEcho = await delegateTask(
      { subagentId: 'verifier', objective: 'x' },
      {
        subagents: specs,
        recordTelemetry: false,
        executor: async () => ({
          exitCode: 0,
          stderr: '',
          stdout: JSON.stringify({
            status: 'pass',
            summary: 'ok',
            evidence: [],
            filesTouched: [],
            zone1Requested: false,
            followUps: [],
            provenance: {
              subagentId: 'verifier',
              harness: 'opencode',
              modelId: 'm1',
              taskClass: 'code-and-unit-test',
              contextEchoDigest: '000000000000',
            },
          }),
        }),
      },
    );
    assert.equal(badEcho.ok, false);
    assert.equal(badEcho.code, 'CONTEXT_ECHO_MISMATCH');
  });
});
