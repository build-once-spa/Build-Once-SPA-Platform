import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';
import type { RfcManifest, RfcRuleSpec } from '#rfc/types/score.ts';

const tempDirs: string[] = [];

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
  ...overrides,
});

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('auditRulesController CLI', () => {
  it('writes proposal JSON and Markdown and exits non-zero when --fail-on-trigger fires', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-audit-cli-'));
    tempDirs.push(dir);
    const manifestPath = path.join(dir, 'rules', 'rfc-manifest.json');
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    const manifest: RfcManifest = {
      schemaVersion: '1.0',
      version: 'v2.63',
      name: 'Test Manifest',
      defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
      rules: [
        makeRule({
          id: 'RFC-001-STRICT-BARREL-MUST',
          tier: 'MUST',
          title: 'Forbid internal barrel exports across packages',
          why: 'Internal barrel exports break tree-shaking.',
        }),
        makeRule({
          id: 'RFC-001-PREFER-SUBPATH-SHOULD',
          tier: 'SHOULD',
          title: 'Avoid internal barrel exports in favor of subpath imports',
          why: 'Internal barrel exports hinder modularity.',
        }),
      ],
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    const res = await dispatchGovernanceCli(
      [
        'audit-rules',
        '--root', dir,
        '--manifest', 'rules/rfc-manifest.json',
        '--proposal-out', 'out/proposal.json',
        '--markdown-out', 'out/audit.md',
        '--fail-on-trigger',
      ],
      { cwd: dir },
    );

    assert.equal(res.ok, false);
    assert.equal(res.statusCode, 422);
    const proposal = JSON.parse(fs.readFileSync(path.join(dir, 'out/proposal.json'), 'utf8')) as {
      humanGuarded: boolean;
      autoMergeAllowed: boolean;
    };
    assert.equal(proposal.humanGuarded, true);
    assert.equal(proposal.autoMergeAllowed, false);
    assert.match(fs.readFileSync(path.join(dir, 'out/audit.md'), 'utf8'), /Human-Guarded Changeset/);
  });
});
