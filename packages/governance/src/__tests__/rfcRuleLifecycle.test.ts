import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  auditRfcRuleReferences,
  buildRfcRuleMigrationMap,
  diffRfcManifests,
  dispatchGovernanceCli,
  formatRfcRuleMigrationMarkdown,
  loadRfcManifest,
  resolveRfcRuleId,
  runRfcScore,
  validateRfcRuleLifecycle,
} from '../index.ts';
import type { RfcManifest } from '../index.ts';

const BASE_RULE = {
  id: 'RFC-001-ALPHA',
  rfc: 'RFC-001',
  section: '§10.4',
  title: 'Alpha rule',
  docUrl: 'https://example.com/rfc-001#alpha',
  tier: 'MUST' as const,
  weight: 15,
  appliesTo: ['src/**/*.ts'],
  engine: 'semantic' as const,
  rubric: 'Keep alpha behavior.',
  why: 'Alpha keeps contracts honest.',
  fixSuggestion: 'Restore alpha behavior.',
};

const RETIRED_RULE = { ...BASE_RULE, id: 'RFC-001-ALPHA-OLD', title: 'Old alpha rule' };

function validAlias() {
  return {
    id: RETIRED_RULE.id,
    canonicalId: BASE_RULE.id,
    since: 'v2.38',
    retiredIn: 'v2.38',
    reason: 'Merged into the canonical alpha rule.',
    owner: 'bbcawodu',
    reviewBy: '2027-12-31',
    expiresAt: '2027-12-31',
  };
}

function manifest(overrides: Partial<RfcManifest> = {}): RfcManifest {
  return {
    schemaVersion: '1.1',
    version: 'v2.38',
    name: 'Lifecycle Test Manifest',
    defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
    rules: [BASE_RULE],
    ruleAliases: [validAlias()],
    ...overrides,
  };
}

function createTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rfc-lifecycle-test-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('RFC rule lifecycle validation and resolution', () => {
  it('should keep legacy manifests without lifecycle metadata valid', () => {
    const legacy: RfcManifest = {
      schemaVersion: '1.0',
      version: 'v2.38',
      name: 'Lifecycle Test Manifest',
      defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
      rules: [BASE_RULE],
    };
    const result = validateRfcRuleLifecycle(legacy);
    assert.equal(result.ok, true);
    assert.deepEqual(result.activeRuleIds, ['RFC-001-ALPHA']);
    assert.equal(result.aliasCount, 0);
  });

  it('should validate a healthy alias and deprecated rule with supersession metadata', () => {
    const deprecated = {
      ...RETIRED_RULE,
      lifecycle: 'deprecated' as const,
      deprecation: {
        since: 'v2.38',
        reason: 'Superseded by alpha.',
        owner: 'bbcawodu',
        supersededBy: BASE_RULE.id,
      },
    };
    const result = validateRfcRuleLifecycle(manifest({ rules: [BASE_RULE, deprecated], ruleAliases: [] }));
    assert.equal(result.ok, true);
    assert.deepEqual(result.deprecatedRuleIds, ['RFC-001-ALPHA-OLD']);
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0] ?? '', /deprecated/);
  });

  it('should fail closed on duplicate, malformed, reused, dangling, cyclic, and expired lifecycle entries', () => {
    const expired = { ...validAlias(), expiresAt: '2020-01-01' };
    const manifestWithErrors = manifest({
      rules: [
        BASE_RULE,
        { ...BASE_RULE },
        { ...RETIRED_RULE, lifecycle: 'deprecated' as const },
        {
          ...RETIRED_RULE,
          id: 'RFC-001-BAD-LIFECYCLE',
          lifecycle: 'retired' as never,
          deprecation: {
            since: 'bad',
            reason: '',
            owner: '',
            supersededBy: 'NOPE',
          },
        },
      ],
      ruleAliases: [
        expired,
        {
          ...validAlias(),
          id: 'RFC-001-BETA-OLD',
          reason: '',
          owner: '',
        },
        { ...validAlias(), id: BASE_RULE.id },
        { ...validAlias(), id: 'RFC-001-GAMMA-OLD', canonicalId: 'RFC-001-MISSING' },
        { ...validAlias(), id: 'RFC-001-DELTA-OLD', canonicalId: 'RFC-001-DELTA-OLD' },
        { ...validAlias() },
      ],
    });
    const result = validateRfcRuleLifecycle(manifestWithErrors, new Date('2026-12-25T00:00:00Z'));
    assert.equal(result.ok, false);
    const joined = result.errors.join('\n');
    assert.match(joined, /Duplicate active rule id/);
    assert.match(joined, /missing lifecycle metadata/);
    assert.match(joined, /invalid lifecycle/);
    assert.match(joined, /Duplicate rule alias id/);
    assert.match(joined, /collides with an active rule id/);
    assert.match(joined, /targets missing or non-canonical/);
    assert.match(joined, /cannot target itself/);
    assert.match(joined, /expired on/);
    assert.match(joined, /requires non-empty reason/);
  });

  it('should reject aliases targeting deprecated rules and resolve active/deprecated/aliased/missing IDs deterministically', () => {
    const deprecated = {
      ...RETIRED_RULE,
      lifecycle: 'deprecated' as const,
      deprecation: {
        since: 'v2.38',
        reason: 'Superseded by alpha.',
        owner: 'bbcawodu',
        supersededBy: BASE_RULE.id,
      },
    };
    const m = manifest({ rules: [BASE_RULE, deprecated] });
    const invalidTarget = validateRfcRuleLifecycle(manifest({ rules: [BASE_RULE, deprecated], ruleAliases: [{ ...validAlias(), canonicalId: RETIRED_RULE.id }] }));
    assert.match(invalidTarget.errors.join('\n'), /must target an active rule/);
    assert.deepEqual(resolveRfcRuleId(m, BASE_RULE.id), {
      requestedId: BASE_RULE.id,
      canonicalId: BASE_RULE.id,
      deprecated: false,
      deprecatedMetadata: undefined,
      warning: undefined,
    });
    const deprecatedResolution = resolveRfcRuleId(m, RETIRED_RULE.id);
    assert.equal(deprecatedResolution?.deprecated, true);
    assert.equal(deprecatedResolution?.canonicalId, BASE_RULE.id);
    assert.match(deprecatedResolution?.warning ?? '', /deprecated/);

    const aliasResolution = resolveRfcRuleId(manifest(), RETIRED_RULE.id);
    assert.equal(aliasResolution?.canonicalId, BASE_RULE.id);
    assert.equal(aliasResolution?.alias?.retiredIn, 'v2.38');
    assert.match(aliasResolution?.warning ?? '', /retired in v2\.38/);
    assert.equal(resolveRfcRuleId(manifest(), 'RFC-001-MISSING'), null);
  });

  it('should build a stable migration map and markdown table', () => {
    const m = manifest({
      ruleAliases: [
        { ...validAlias(), id: 'RFC-001-ZETA-OLD' },
        validAlias(),
      ],
    });
    const map = buildRfcRuleMigrationMap(m);
    assert.deepEqual(map.map((entry) => entry.id), ['RFC-001-ALPHA-OLD', 'RFC-001-ZETA-OLD']);
    const md = formatRfcRuleMigrationMarkdown('v2.38', map.map((entry) => ({ ...entry, reason: 'Merged | simplified' })));
    assert.match(md, /RFC-001-ALPHA-OLD/);
    assert.match(md, /Merged \\\| simplified/);
    assert.match(formatRfcRuleMigrationMarkdown('v2.38', []), /No retired rule IDs/);
  });

  it('should diff added, removed, changed, and alias entries deterministically', () => {
    const nextRule = {
      ...BASE_RULE,
      tier: 'SHOULD' as const,
      title: 'Beta rule',
      id: 'RFC-001-BETA',
    };
    const from = manifest({ version: 'v2.37', ruleAliases: [{ ...validAlias(), id: 'RFC-001-OLD-REMOVED' }] });
    const to = manifest({
      version: 'v2.38',
      rules: [{ ...BASE_RULE, title: 'Alpha rule updated' }, nextRule],
      ruleAliases: [validAlias(), {
        ...validAlias(),
        id: 'RFC-001-NEW-ALIAS',
        canonicalId: nextRule.id,
      }],
    });
    const diff = diffRfcManifests(from, to);
    assert.deepEqual(diff.addedRuleIds, ['RFC-001-BETA']);
    assert.deepEqual(diff.removedRuleIds, []);
    assert.equal(diff.changedRules[0]?.id, BASE_RULE.id);
    assert.ok(diff.changedRules[0]?.changes.some((change) => change.field === 'title'));
    assert.deepEqual(diff.addedAliases.map((alias) => alias.id), ['RFC-001-ALPHA-OLD', 'RFC-001-NEW-ALIAS']);
    assert.deepEqual(diff.removedAliases.map((alias) => alias.id), ['RFC-001-OLD-REMOVED']);
  });
});

describe('RFC active reference audit', () => {
  it('should flag retired IDs in active files while ignoring historical and generated paths', () => {
    const repo = createTempRepo({
      'README.md': 'Use `RFC-001-ALPHA-OLD` legacy name.\n',
      'docs/guide.md': 'Current guidance uses `RFC-001-ALPHA`.\n',
      'docs/post-mortems/PM-001.md': 'Historical `RFC-001-ALPHA-OLD`.\n',
      'CHANGELOG.md': 'Old `RFC-001-ALPHA-OLD`.\n',
      'archive/snapshot.md': 'Archived `RFC-001-ALPHA-OLD`.\n',
      'node_modules/pkg/README.md': 'Dep `RFC-001-ALPHA-OLD`.\n',
      'package-lock.json': '{"note":"RFC-001-ALPHA-OLD"}\n',
    });
    const result = auditRfcRuleReferences(repo, manifest());
    assert.equal(result.ok, false);
    assert.equal(result.scannedFiles, 2);
    assert.equal(result.findings.length, 1);
    assert.equal(result.findings[0]?.file, 'README.md');
    assert.equal(result.findings[0]?.retiredId, RETIRED_RULE.id);

    const empty = auditRfcRuleReferences(repo, manifest({ ruleAliases: [] }));
    assert.equal(empty.ok, true);
    assert.equal(empty.scannedFiles, 0);
  });

  it('should cap reference findings when maxFindings is set', () => {
    const repo = createTempRepo({
      'README.md': 'RFC-001-ALPHA-OLD and RFC-001-ALPHA-OLD again\n',
      'docs/a.md': 'RFC-001-ALPHA-OLD\n',
    });
    const result = auditRfcRuleReferences(repo, manifest(), { maxFindings: 1 });
    assert.equal(result.findings.length, 1);
  });
});

describe('manifest loader, scoring, and CLI integration', () => {
  it('should preserve aliases through the loader and reject malformed top-level aliases', async () => {
    const repo = createTempRepo({ 'manifest.json': JSON.stringify(manifest()) });
    const loaded = await loadRfcManifest({ rootDir: repo, rfcSource: 'manifest.json' });
    assert.equal(loaded.manifest.ruleAliases?.length, 1);
    const badRepo = createTempRepo({ 'bad.json': JSON.stringify({ ...manifest(), ruleAliases: 'nope' }) });
    await assert.rejects(() => loadRfcManifest({ rootDir: badRepo, rfcSource: 'bad.json' }), /ruleAliases must be an array/);
  });

  it('should reject an invalid lifecycle graph and never double-score aliases in rfc-score', async () => {
    const repo = createTempRepo({
      'invalid.json': JSON.stringify(manifest({ ruleAliases: [{ ...validAlias(), canonicalId: 'RFC-001-MISSING' }] })),
      'valid.json': JSON.stringify(manifest()),
      'src/ok.ts': 'export const ok = true;\n',
    });
    await assert.rejects(
      () => runRfcScore({ rootDir: repo, rfcSource: 'invalid.json', files: ['src/ok.ts'] }),
      /Invalid RFC manifest lifecycle metadata/,
    );
    const report = await runRfcScore({
      rootDir: repo,
      rfcSource: 'valid.json',
      files: ['src/ok.ts'],
    });
    assert.equal(report.ok, true);
    assert.equal(report.score, 100);
    assert.equal(report.findings.length, 0);
  });

  it('should expose list, resolve, diff, validate, and migration-map through the CLI', async () => {
    const repo = createTempRepo({
      'manifest.json': JSON.stringify(manifest()),
      'before.json': JSON.stringify(manifest({ version: 'v2.37', ruleAliases: [] })),
      'after.json': JSON.stringify(manifest()),
      'README.md': 'Current docs still mention RFC-001-ALPHA-OLD.\n',
    });
    const warnings: string[] = [];
    const opts = { cwd: repo, serviceOverrides: { warn: (message: string) => warnings.push(message) } };

    const list = await dispatchGovernanceCli([
      'rfc-rules',
      'list',
      '--rfc-source',
      'manifest.json',
    ], opts);
    assert.equal(list.ok, true);
    assert.equal((list.body.data as { aliasCount?: number }).aliasCount, undefined);
    assert.equal((list.body.data as { ruleCount: number }).ruleCount, 1);

    const resolve = await dispatchGovernanceCli([
      'rfc-rules',
      'resolve',
      '--rfc-source',
      'manifest.json',
      '--id',
      RETIRED_RULE.id,
    ], opts);
    assert.equal(resolve.ok, true);
    assert.equal((resolve.body.data as { canonicalId: string }).canonicalId, BASE_RULE.id);
    assert.equal(warnings.length, 1);

    const missingId = await dispatchGovernanceCli([
      'rfc-rules',
      'resolve',
      '--rfc-source',
      'manifest.json',
    ], opts);
    assert.equal(missingId.statusCode, 400);
    const missingRule = await dispatchGovernanceCli([
      'rfc-rules',
      'resolve',
      '--rfc-source',
      'manifest.json',
      '--id',
      'NOPE',
    ], opts);
    assert.equal(missingRule.statusCode, 404);

    const diff = await dispatchGovernanceCli([
      'rfc-rules',
      'diff',
      '--from',
      'before.json',
      '--to',
      'after.json',
    ], opts);
    assert.equal(diff.ok, true);
    assert.equal((diff.body.data as { addedAliases: unknown[] }).addedAliases.length, 1);
    const badDiff = await dispatchGovernanceCli([
      'rfc-rules',
      'diff',
      '--from',
      'before.json',
    ], opts);
    assert.equal(badDiff.statusCode, 400);

    const validate = await dispatchGovernanceCli([
      'rfc-rules',
      'validate',
      '--rfc-source',
      'manifest.json',
      '--check-references',
    ], opts);
    assert.equal(validate.ok, true);
    assert.equal((validate.body.data as { references: { findings: unknown[] } }).references.findings.length, 1);
    const failRefs = await dispatchGovernanceCli(
      [
        'rfc-rules',
        'validate',
        '--rfc-source',
        'manifest.json',
        '--check-references',
        '--fail-on-references',
      ],
      opts,
    );
    assert.equal(failRefs.statusCode, 422);

    const map = await dispatchGovernanceCli([
      'rfc-rules',
      'migration-map',
      '--rfc-source',
      'manifest.json',
      '--format',
      'markdown',
    ], opts);
    assert.equal(map.ok, true);
    assert.match(map.rawText ?? '', /RFC-001-ALPHA-OLD/);
    assert.equal((map.body.data as { retiredRules: unknown[] }).retiredRules.length, 1);

    const badSub = await dispatchGovernanceCli([
      'rfc-rules',
      'bogus',
      '--rfc-source',
      'manifest.json',
    ], opts);
    assert.equal(badSub.statusCode, 400);
  });
});
