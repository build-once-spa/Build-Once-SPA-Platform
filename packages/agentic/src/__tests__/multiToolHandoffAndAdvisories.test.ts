import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_AGENT_TARGETS,
  buildMultiToolHandoff,
  dispatchAgenticCli,
  evaluateTelemetryAdvisories,
  verifyContextEcho,
  type SessionTelemetryRecord,
} from '../index.ts';

function makeTempWorkspace(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bos-agentic-handoff-'));
  fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ai', 'core.md'), '# Core\nNever push to main.\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.ai', 'modules', 'code-and-ts-style.md'), '# Code\nStrict TS.\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.ai', 'modules', 'docs-and-ux-copy.md'), '# Docs\nPlain language.\n', 'utf8');
  return dir;
}

describe('@build-once-spa/agentic — multi-tool catalog, handoff echo & telemetry advisories', () => {
  it('exposes all 11 sanctioned multi-tool targets across C0-C3', () => {
    assert.equal(DEFAULT_AGENT_TARGETS.length, 11);
    const ids = new Set(DEFAULT_AGENT_TARGETS.map((t) => t.id));
    for (const id of [
      'gemini-cli-free',
      'claude-code-subscription',
      'codex-cli-subscription',
      'cursor-agent-pool',
    ]) {
      assert.ok(ids.has(id), `Expected target ${id}`);
    }
  });

  it('blocks private-repo handoff to public-oss-only tools with 403 and compliant failover', () => {
    const res = buildMultiToolHandoff({
      to: 'freebuff',
      taskClass: 'code-and-unit-test',
      roleTier: 'executor',
      dataClassification: 'private-repo',
      selectedModules: ['code-and-ts-style'],
      handoffLedgerPath: 'HANDOFF.md',
      ledgerMarkdown: '# Handoff\n',
    });

    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.statusCode, 403);
      assert.equal(res.errorCode, 'PRIVACY_EGRESS_BLOCKED');
      assert.ok(res.recommendedFailover);
      assert.ok(res.recommendedFailover.safeDataClasses.includes('private-repo'));
    }
  });

  it('generates deterministic Turn-1 CONTEXT_ECHO digest and verifies matching/mismatching echoes', async () => {
    const dir = makeTempWorkspace();
    const res = await dispatchAgenticCli(
      [
        'handoff',
        '--to',
        'freebuff',
        '--task-class',
        'code-and-unit-test',
        '--data',
        'public-oss',
        '--dry-run',
        '--compact',
      ],
      { cwd: dir },
    );

    assert.equal(res.ok, true);
    assert.equal(res.statusCode, 200);
    const data = res.body.data as { contextEchoDigest: string; selectedModules: string[]; resumePrompt: string };
    assert.match(data.contextEchoDigest, /^[0-9a-f]{12}$/);
    assert.deepEqual(data.selectedModules, ['code-and-ts-style']);
    assert.match(data.resumePrompt, /plan\/ticket gate before implementation/);
    assert.ok(res.rawText?.includes(`echo=${data.contextEchoDigest}`));

    const pass = verifyContextEcho(`CONTEXT_ECHO: ${data.contextEchoDigest}\nNext step: run tests`, data.contextEchoDigest);
    assert.equal(pass.ok, true);

    const cliVerifyPass = await dispatchAgenticCli(
      [
        'handoff',
        '--verify-echo',
        `CONTEXT_ECHO: ${data.contextEchoDigest}`,
        '--expected-digest',
        data.contextEchoDigest,
        '--compact',
      ],
      { cwd: dir },
    );
    assert.equal(cliVerifyPass.ok, true);

    const cliVerifyFail = await dispatchAgenticCli(
      [
        'handoff',
        '--verify-echo',
        'CONTEXT_ECHO: 000000000000',
        '--expected-digest',
        data.contextEchoDigest,
      ],
      { cwd: dir },
    );
    assert.equal(cliVerifyFail.ok, false);
    assert.equal(cliVerifyFail.statusCode, 422);
  });

  it('emits empirical quota, mechanical C2 overburn, and handback advisories via observe summary --compact', async () => {
    const records: SessionTelemetryRecord[] = [
      {
        sessionId: 's1',
        timestamp: '2026-12-22T00:00:00.000Z',
        repo: 'org/repo',
        taskClass: 'docs-only',
        toolId: 'agy',
        modelId: 'gemini',
        costClass: 'C2',
        toolsUsed: ['read_file'],
        filesTouchedCount: 1,
        commandsRunCount: 1,
        gateOutcomes: { lint: 'pass' },
        handbackCount: 2,
        tokenEvidence: 'estimated',
      },
      {
        sessionId: 's2',
        timestamp: '2026-12-22T01:00:00.000Z',
        repo: 'org/repo',
        taskClass: 'read-only-audit',
        toolId: 'agy',
        modelId: 'gemini',
        costClass: 'C2',
        toolsUsed: ['read_file'],
        filesTouchedCount: 0,
        commandsRunCount: 2,
        gateOutcomes: { lint: 'pass' },
        handbackCount: 3,
        tokenEvidence: 'estimated',
      },
    ];

    const advisories = evaluateTelemetryAdvisories(records, { agyRemainingPct: 35 });
    const codes = advisories.map((a) => a.code);
    assert.deepEqual(codes, ['LOW_SUBSCRIPTION_QUOTA', 'MECHANICAL_C2_OVERBURN', 'HIGH_HANDBACK_REWORK']);

    const dir = makeTempWorkspace();
    const res = await dispatchAgenticCli(
      ['observe', 'summary', '--agy-remaining-pct', '35', '--compact'],
      { cwd: dir },
    );
    assert.equal(res.ok, true);
    assert.ok(res.rawText?.includes('LOW_SUBSCRIPTION_QUOTA'));
  });

  it('supports --compact on route and tool-floor', async () => {
    const routeRes = await dispatchAgenticCli([
      'route',
      '--role',
      'executor',
      '--data',
      'public-oss',
      '--compact',
    ]);
    assert.equal(routeRes.ok, true);
    assert.ok(routeRes.rawText?.startsWith('ROUTE '));
    assert.equal(routeRes.rawText?.includes('\n'), false);

    const floorRes = await dispatchAgenticCli([
      'tool-floor',
      '--task-class',
      'read-only-audit',
      '--compact',
    ]);
    assert.equal(floorRes.ok, true);
    assert.ok(floorRes.rawText?.startsWith('TOOL_FLOOR read-only-audit'));
    assert.equal(floorRes.rawText?.includes('\n'), false);
  });
});
