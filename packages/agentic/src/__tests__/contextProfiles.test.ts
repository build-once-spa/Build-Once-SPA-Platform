import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CANONICAL_TASK_CLASSES,
  dispatchAgenticCli,
  evaluateAllContextProfiles,
  evaluateContextProfile,
  resolveContextProfileSpec,
  type ContextSources,
} from '../index.ts';

const NOW = new Date('2026-12-22T00:00:00Z');

const SAMPLE_SOURCES: ContextSources = {
  core: '# Core\n\n- Keep modules small.\n',
  modules: [
    { name: 'communication-evidence', description: 'Docs & evidence', body: 'A'.repeat(1200) },
    { name: 'engineering-baseline', description: 'Code invariants', body: 'B'.repeat(2000) },
    { name: 'cloud-aws-cdk', description: 'Cloud IaC', body: 'C'.repeat(2400) },
    { name: 'ui-components', description: 'Web components', body: 'D'.repeat(1600) },
  ],
  environment: [{ text: 'Node 22.18 verified', verifiedAt: '2026-12-20' }],
};

function makeMultiModuleRepo(extraDocBytes = 0): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-profiles-'));
  fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ai', 'core.md'), '# Core\n\n- Keep modules focused.\n');
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'communication-evidence.md'),
    `---\ndescription: Docs rules\n---\n\nWrite clear docs.\n${'x'.repeat(extraDocBytes)}\n`,
  );
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'cloud-aws-cdk.md'),
    '---\ndescription: Cloud infra\n---\n\nUse OIDC.\n',
  );
  fs.writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: '1.0',
      version: 'v2.28',
      rules: [{ id: 'R1', rfc: 'RFC-007' }],
    }),
  );
  fs.writeFileSync(
    path.join(dir, 'build-once-spa.config.json'),
    JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' } } }),
  );
  return dir;
}

describe('Focused context profiles (#65, RFC-007 §2)', () => {
  it('should select only relevant modules per task class, apply overrides, and report saved bytes/tokens', () => {
    const all = evaluateAllContextProfiles(SAMPLE_SOURCES, 1000);
    assert.equal(all.length, CANONICAL_TASK_CLASSES.length);

    const docs = evaluateContextProfile('docs-only', SAMPLE_SOURCES, 1000);
    assert.deepEqual(docs.selectedModules, ['communication-evidence']);
    assert.ok(docs.omittedModules.includes('cloud-aws-cdk'));
    assert.ok(docs.omittedModules.includes('ui-components'));
    assert.equal(docs.environmentBytes, 0);
    assert.equal(docs.totalActiveBytes, 2200);
    assert.equal(docs.estActiveTokens, 550);
    assert.ok(docs.savedBytesVsAll > 5000);
    assert.equal(docs.withinBudget, true);

    const cloud = evaluateContextProfile('cloud-iam-or-ci', SAMPLE_SOURCES, 1000);
    assert.ok(cloud.selectedModules.includes('cloud-aws-cdk'));
    assert.ok(cloud.environmentBytes > 0);

    const overriddenSpec = resolveContextProfileSpec('docs-only', {
      'docs-only': { includeEnvironment: true, maxActiveBytes: 16_384 },
    });
    assert.equal(overriddenSpec.includeEnvironment, true);
    assert.equal(overriddenSpec.maxActiveBytes, 16_384);
  });

  it('should report per-profile bytes/tokens via CLI and fail on invalid or over-budget profiles', async () => {
    const dir = makeMultiModuleRepo();
    const opts = { cwd: dir, serviceOverrides: { now: () => NOW } };
    try {
      await dispatchAgenticCli(['context', 'sync'], opts);

      const report = await dispatchAgenticCli([
        'context',
        'check',
        '--report',
        '--profile',
        'docs-only',
      ], opts);
      assert.equal(report.ok, true);
      assert.match(report.rawText ?? '', /docs-only/);
      assert.match(report.rawText ?? '', /saved ~\d+ tok/);

      const invalid = await dispatchAgenticCli([
        'context',
        'check',
        '--report',
        '--profile',
        'bogus',
      ], opts);
      assert.equal(invalid.ok, false);
      assert.equal(invalid.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }

    const hugeDir = makeMultiModuleRepo(25_000);
    const hugeOpts = { cwd: hugeDir, serviceOverrides: { now: () => NOW } };
    try {
      await dispatchAgenticCli(['context', 'sync'], hugeOpts);
      const overBudget = await dispatchAgenticCli([
        'context',
        'check',
        '--report',
        '--profile',
        'docs-only',
      ], hugeOpts);
      assert.equal(overBudget.ok, false);
      assert.equal(overBudget.exitCode, 1);
      assert.match(overBudget.rawText ?? '', /OVER BUDGET/);
    } finally {
      fs.rmSync(hugeDir, { recursive: true, force: true });
    }
  });
});
