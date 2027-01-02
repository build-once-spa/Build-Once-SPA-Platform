import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { runAuditRules } from '#auditRules/auditRulesEngine.ts';
import type { RfcManifest, RfcRuleSpec } from '#rfc/types/score.ts';

const tempDirs: string[] = [];

const makeTempDir = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-audit-engine-'));
  tempDirs.push(dir);
  return dir;
};

const makeRule = (overrides: Partial<RfcRuleSpec> & { id: string }): RfcRuleSpec => ({
  rfc: 'RFC-001',
  section: '§1.1',
  title: `Rule ${overrides.id}`,
  docUrl: 'https://example.com/rfc-001',
  tier: 'MUST',
  weight: 10,
  appliesTo: ['**/*.ts'],
  engine: 'ast',
  why: 'Maintain deterministic code quality.',
  fixSuggestion: 'Refactor to comply.',
  examplesRef: `examples/${overrides.id}.md`,
  rubric: 'Keep modules focused and explicit.',
  ...overrides,
});

const writeManifest = (
  dir: string,
  rules: readonly RfcRuleSpec[],
  extra: Record<string, unknown> = {},
): string => {
  const manifestPath = path.join(dir, 'rules', 'rfc-manifest.json');
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  const manifest: RfcManifest & Record<string, unknown> = {
    schemaVersion: '1.0',
    version: 'v2.63',
    name: 'Test Manifest',
    defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
    rules,
    ...extra,
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  return manifestPath;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('runAuditRules', () => {
  it('passes when all thresholds, examplesRef completeness, and overlap checks are satisfied', async () => {
    const dir = makeTempDir();
    writeManifest(dir, [
      makeRule({
        id: 'RFC-001-ALPHA',
        title: 'Forbid implicit globals',
        why: 'Avoid hidden state.',
        engine: 'ast',
      }),
      makeRule({
        id: 'RFC-004-BETA',
        rfc: 'RFC-004',
        title: 'Require ticket link',
        why: 'Traceability matters.',
        engine: 'semantic',
      }),
    ]);

    const report = await runAuditRules({ rootDir: dir });
    assert.equal(report.ok, true);
    assert.equal(report.triggered, false);
    assert.equal(report.counts.activeRules, 2);
    assert.equal(report.counts.byEnforcement.static, 1);
    assert.equal(report.counts.byEnforcement.semantic, 1);
    assert.equal(report.proposal.humanGuarded, true);
    assert.equal(report.proposal.autoMergeAllowed, false);
    assert.equal(report.proposal.examplesRefIntegrityOk, true);
  });

  it('triggers every budget threshold and detects missing examplesRef', async () => {
    const dir = makeTempDir();
    const longRubric = Array.from({ length: 15 }, (_, i) => `word${i}`).join(' ');
    writeManifest(
      dir,
      [
        makeRule({ id: 'R1', rubric: longRubric }),
        makeRule({ id: 'R2', rubric: 'short rubric', examplesRef: '' }),
        makeRule({ id: 'R3', rubric: 'another rubric', lifecycle: 'deprecated' }),
      ],
      { updatesSinceLastAudit: 6 },
    );

    const report = await runAuditRules({
      rootDir: dir,
      thresholds: {
        maxActiveRules: 1,
        maxTotalRubricWords: 10,
        maxSingleRubricWords: 10,
        maxManifestBytes: 100,
        maxUpdatesSinceLastAudit: 5,
        requireAllExamplesRef: true,
      },
    });

    assert.equal(report.triggered, true);
    const fired = new Set(report.triggers.filter((t) => t.triggered).map((t) => t.id));
    assert.ok(fired.has('active-rules-budget'));
    assert.ok(fired.has('total-rubric-words'));
    assert.ok(fired.has('single-rubric-words'));
    assert.ok(fired.has('manifest-bytes'));
    assert.ok(fired.has('updates-since-last-audit'));
    assert.ok(fired.has('missing-examples-ref'));
    assert.equal(report.proposal.examplesRefIntegrityOk, false);
    assert.deepEqual(report.proposal.missingExamplesRefRuleIds, ['R2']);
  });

  it('computes minor-version delta from version vs lastAuditedVersion when updatesSinceLastAudit is absent', async () => {
    const dir = makeTempDir();
    writeManifest(
      dir,
      [makeRule({
        id: 'RFC-001-ALPHA',
        title: 'Forbid implicit globals',
        why: 'Avoid hidden state.',
      })],
      { version: 'v2.91', lastAuditedVersion: 'v2.75' },
    );

    const report = await runAuditRules({ rootDir: dir });
    assert.equal(report.counts.updatesSinceLastAudit, 16);
    const trigger = report.triggers.find((t) => t.id === 'updates-since-last-audit');
    assert.equal(trigger?.triggered, true);
    assert.equal(trigger?.actual, 16);
  });
});
