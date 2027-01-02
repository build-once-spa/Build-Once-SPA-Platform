import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  dispatchAgenticCli,
  resolveAgentTarget,
  type QuotaPoolSnapshot,
  type RoutingPolicy,
} from '../index.ts';

const NOW = '2026-12-22T02:00:00Z';

describe('resolveAgentTarget (#61 cost, freedom, privacy & zero-lockout router)', () => {
  it('should offload public-oss mechanical work to $0 C1_HOSTED_FREE and emit a measured optimization advisory', () => {
    const route = resolveAgentTarget(
      {
        roleTier: 'mechanical',
        dataClassification: 'public-oss',
        currentTargetId: 'antigravity-gemini-pool',
      },
      { now: NOW, pools: {} },
    );

    assert.equal(route.ok, true);
    assert.equal(route.selected?.costClass, 'C1_HOSTED_FREE');
    assert.ok(['freebuff-cli', 'opencode-zen-free'].includes(route.selected?.id ?? ''));
    assert.equal(route.handoffRequired, true);
    assert.equal(route.optimizationAdvisory?.evidenceKind, 'measured');
    assert.match(route.optimizationAdvisory?.summary ?? '', /0% frontier quota/);
  });

  it('should enforce RFC-004 §3.2 privacy egress guard on private-repo and restricted-local tasks', () => {
    const privateRoute = resolveAgentTarget(
      { roleTier: 'mechanical', dataClassification: 'private-repo' },
      { now: NOW, pools: {} },
    );
    assert.equal(privateRoute.ok, true);
    assert.equal(privateRoute.selected?.id, 'ollama-local-coder');
    const deniedPrivate = privateRoute.rejected
      .filter((r) => r.code === 'PRIVACY_EGRESS_DENIED')
      .map((r) => r.targetId);
    assert.ok(deniedPrivate.includes('freebuff-cli'));
    assert.ok(deniedPrivate.includes('opencode-zen-free'));

    const restrictedRoute = resolveAgentTarget(
      { roleTier: 'executor', dataClassification: 'restricted-local' },
      { now: NOW, pools: {} },
    );
    assert.equal(restrictedRoute.ok, true);
    assert.equal(restrictedRoute.selected?.id, 'ollama-local-coder');
    assert.equal(restrictedRoute.fallbacks.length, 0);
    assert.ok(restrictedRoute.rejected.some((r) => r.targetId === 'antigravity-gemini-pool' && r.code === 'PRIVACY_EGRESS_DENIED'));
  });

  it('should fail over across independent C2 pools on 429 exhaustion or <20% headroom and fall back to C3 burst', () => {
    const lowHeadroom: QuotaPoolSnapshot = {
      now: NOW,
      pools: {
        'agy-gemini': { remainingPct: 12 },
        'agy-third-party': { remainingPct: 85 },
      },
    };
    const failover = resolveAgentTarget(
      {
        roleTier: 'planner',
        dataClassification: 'private-repo',
        currentTargetId: 'antigravity-gemini-pool',
      },
      lowHeadroom,
    );
    assert.equal(failover.ok, true);
    assert.equal(failover.selected?.id, 'antigravity-third-party-pool');
    assert.equal(failover.handoffRequired, true);
    assert.match(failover.optimizationAdvisory?.summary ?? '', /12%/);

    const bothC2Exhausted: QuotaPoolSnapshot = {
      now: NOW,
      pools: {
        'agy-gemini': { remainingPct: 0, exhaustedUntil: '2026-12-23T00:00:00Z' },
        'agy-third-party': { remainingPct: 50, exhaustedUntil: '2026-12-22T08:00:00Z' },
        'claude-code': { remainingPct: 0, exhaustedUntil: '2026-12-23T00:00:00Z' },
        'codex-cli': { remainingPct: 0, exhaustedUntil: '2026-12-23T00:00:00Z' },
        'cursor-pool': { remainingPct: 0, exhaustedUntil: '2026-12-23T00:00:00Z' },
        'byok-payg': { remainingPct: 100, remainingBudgetUsd: 25 },
      },
    };
    const burst = resolveAgentTarget(
      { roleTier: 'planner', dataClassification: 'private-repo' },
      bothC2Exhausted,
    );
    assert.equal(burst.ok, true);
    assert.equal(burst.selected?.id, 'byok-open-routed-payg');
    assert.equal(burst.selected?.costClass, 'C3_PAYG_METERED');
    assert.ok(burst.rejected.some((r) => r.targetId === 'antigravity-gemini-pool' && r.code === 'QUOTA_EXHAUSTED'));
    assert.ok(burst.rejected.some((r) => r.targetId === 'antigravity-third-party-pool' && r.code === 'QUOTA_EXHAUSTED'));
  });

  it('should enforce F0-F3 freedom floors, offline mode, and refusal-fallback escalation to F2/F3', () => {
    const sovereign = resolveAgentTarget(
      { roleTier: 'executor', dataClassification: 'public-oss', minFreedom: 'F3_SOVEREIGN_LOCAL' },
      { now: NOW, pools: {} },
    );
    assert.equal(sovereign.ok, true);
    assert.equal(sovereign.selected?.id, 'ollama-local-coder');

    const offline = resolveAgentTarget(
      { roleTier: 'mechanical', dataClassification: 'public-oss', regionCode: 'offline' },
      { now: NOW, pools: {} },
    );
    assert.equal(offline.ok, true);
    assert.equal(offline.selected?.id, 'ollama-local-coder');
    assert.ok(offline.rejected.some((r) => r.code === 'REGION_OR_OFFLINE_BLOCKED'));

    const afterRefusal = resolveAgentTarget(
      {
        roleTier: 'planner',
        dataClassification: 'public-oss',
        previousRefusalTargetIds: ['antigravity-gemini-pool'],
      },
      { now: NOW, pools: {} },
    );
    assert.equal(afterRefusal.ok, true);
    assert.equal(afterRefusal.selected?.id, 'byok-open-routed-payg');
    assert.ok(afterRefusal.rejected.some((r) => r.targetId === 'antigravity-gemini-pool' && r.code === 'REFUSAL_FALLBACK_EXCLUDED'));
    assert.ok(afterRefusal.rejected.some((r) => r.targetId === 'antigravity-third-party-pool' && r.code === 'FREEDOM_BELOW_FLOOR'));
  });

  it('should apply granular per-repo, path-glob, task-class, role, and freedomWeight overrides', () => {
    const policy: RoutingPolicy = {
      overrides: [
        {
          match: {
            repo: 'openwebclient/shared-browser-client-components',
            pathGlobs: ['src/drm/**'],
            taskClass: 'implementation',
            roleTier: 'executor',
          },
          minFreedom: 'F2_OPEN_ROUTED_API',
          freedomWeight: 0.75,
          costWeight: 0.15,
          capabilityWeight: 0.10,
          preferredTargetIds: ['ollama-local-coder'],
        },
      ],
    };

    const route = resolveAgentTarget(
      {
        roleTier: 'executor',
        dataClassification: 'public-oss',
        repo: 'openwebclient/shared-browser-client-components',
        filePath: 'src/drm/widevineSession.ts',
        taskClass: 'implementation',
      },
      { now: NOW, pools: {} },
      policy,
    );
    assert.equal(route.ok, true);
    assert.equal(route.selected?.id, 'ollama-local-coder');
  });
});

describe('build-once-agentic route CLI', () => {
  it('should exit 0 on resolved route, 1 when no target passes hard filters, and 2 on bad usage', async () => {
    const ok = await dispatchAgenticCli([
      'route',
      '--role', 'mechanical',
      '--data', 'public-oss',
      '--current-target', 'antigravity-gemini-pool',
    ]);
    assert.equal(ok.ok, true);
    assert.equal(ok.exitCode, undefined);
    assert.match(ok.rawText ?? '', /C1_HOSTED_FREE/);

    const impossible = await dispatchAgenticCli([
      'route',
      '--role', 'planner',
      '--data', 'restricted-local',
      '--region', 'offline',
      '--json',
    ]);
    assert.equal(impossible.ok, false);
    assert.equal(impossible.exitCode, 1);
    assert.equal(impossible.rawText, undefined);

    const badRole = await dispatchAgenticCli([
      'route',
      '--role',
      'invalid',
      '--data',
      'public-oss',
    ]);
    assert.equal(badRole.ok, false);
    assert.equal(badRole.exitCode, 2);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-route-'));
    try {
      const poolsPath = path.join(tmpDir, 'pools.json');
      fs.writeFileSync(poolsPath, JSON.stringify({ now: NOW, pools: { 'agy-gemini': { remainingPct: 0 } } }));
      const fromFile = await dispatchAgenticCli(
        [
          'route',
          '--role',
          'planner',
          '--data',
          'private-repo',
          '--pools-json',
          poolsPath,
        ],
        { cwd: tmpDir },
      );
      assert.equal(fromFile.ok, true);
      assert.match(fromFile.rawText ?? '', /antigravity-third-party-pool/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
