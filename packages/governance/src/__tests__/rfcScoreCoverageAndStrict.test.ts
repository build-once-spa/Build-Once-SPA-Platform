import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  DEFAULT_STRICT_HYGIENE_CONFIG,
  DEFAULT_STRUCTURE_CONFIG,
  dispatchGovernanceCli,
  formatRfcScoreMarkdown,
  mergeGovernanceConfig,
  runRfcScore,
} from '../index.ts';
import type { RfcScoreReport } from '../index.ts';

function writeTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rfc-cov-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }

  return dir;
}

const STRICT_MANIFEST = JSON.stringify({
  schemaVersion: '1.0',
  version: 'v2.46',
  name: 'Strict Mechanical Manifest',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    {
      id: 'RFC-001-NO-NON-NULL', rfc: 'RFC-001', section: '§7.7', tier: 'MUST', weight: 10,
      title: 'Forbid non-null assertions', docUrl: 'https://example.com/1',
      appliesTo: ['**/*.ts'], exclude: ['**/*.test.ts'], engine: 'ast', astRule: 'no-non-null',
      why: 'Unchecked ! bypasses strict null checks.', fixSuggestion: 'Use explicit guards.',
    },
    {
      id: 'RFC-001-BARREL-EXPORTS', rfc: 'RFC-001', section: '§5', tier: 'SHOULD', weight: 5,
      title: 'Require barrel index.ts', docUrl: 'https://example.com/2',
      appliesTo: ['**'], engine: 'ast', astRule: 'barrel-exports',
      why: 'Barrels keep module boundaries clean.', fixSuggestion: 'Add index.ts.',
    },
    {
      id: 'RFC-001-STRICT-TSCONFIG', rfc: 'RFC-001', section: '§7.7', tier: 'SHOULD', weight: 5,
      title: 'Require strict tsconfig flags', docUrl: 'https://example.com/3',
      appliesTo: ['tsconfig.json'], engine: 'ast', astRule: 'strict-tsconfig',
      why: 'Strict tsconfig catches null/index errors.', fixSuggestion: 'Set strict flags to true.',
    },
    {
      id: 'RFC-001-NO-SIBLING-REPO-PATHS', rfc: 'RFC-001', section: '§7.8', tier: 'MUST', weight: 10,
      title: 'Forbid sibling paths', docUrl: 'https://example.com/4',
      appliesTo: ['**/*.ts'], engine: 'ast', astRule: 'sibling-paths',
      why: 'Sibling paths fail in CI.', fixSuggestion: 'Use package imports.',
    },
    {
      id: 'RFC-001-PROBLEM-FIRST-DOCS', rfc: 'RFC-001', section: '§1', tier: 'SHOULD', weight: 4,
      title: 'Problem-first docs', docUrl: 'https://example.com/5',
      appliesTo: ['docs/**/*.md'], engine: 'semantic', rubric: 'Problem first.',
      why: 'Clarifies tradeoffs.', fixSuggestion: 'Lead with the problem.',
    },
  ],
});

describe('rfc-score mechanical coverage and strict/structural rule wiring', () => {
  it('merges rfcScore.allFiles and tracks default ref >= v2.45', () => {
    assert.equal(DEFAULT_GOVERNANCE_CONFIG.rfcScore.rfcRef, 'v2.45');
    assert.equal(DEFAULT_GOVERNANCE_CONFIG.rfcScore.allFiles, false);

    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { rfcScore: { allFiles: true } });
    assert.equal(merged.rfcScore.allFiles, true);
  });

  it('reports mechanicalRulesTotal vs semanticRulesTotal and scores strict/structural/dir rules under --all-files', async () => {
    const dir = writeTempRepo({
      'manifest.json': STRICT_MANIFEST,
      'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
      'src/widgets/card.ts': "import { x } from '../../../portfolio/src/main.ts';\nexport const v = (a: string[]) => `${a[0]!}${String(x)}`;\n",
    });

    try {
      const report = await runRfcScore({
        rootDir: dir,
        rfcSource: path.join(dir, 'manifest.json'),
        allFiles: true,
        lintOptions: {
          strictHygiene: { ...DEFAULT_STRICT_HYGIENE_CONFIG, mode: 'enforce' },
          structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' },
        },
      });

      assert.equal(report.ok, false);
      assert.equal(report.mechanicalRulesTotal, 4);
      assert.equal(report.semanticRulesTotal, 1);
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-NO-NON-NULL'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-BARREL-EXPORTS' && f.file === 'src/widgets'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-STRICT-TSCONFIG' && f.file === 'tsconfig.json'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-NO-SIBLING-REPO-PATHS'));

      const md = formatRfcScoreMarkdown(report);
      assert.match(md, /4\/5 rules mechanically verified \(1 semantic\/advisory\)/);

      const cliRes = await dispatchGovernanceCli([
        'rfc-score',
        '--root',
        dir,
        '--rfc-source',
        path.join(dir, 'manifest.json'),
        '--all-files',
        '--compact',
      ]);
      const cliReport = cliRes.body.data as RfcScoreReport;
      assert.equal(cliReport.mechanicalRulesTotal, 4);
      assert.match(cliRes.rawText ?? '', /mech=4\/5/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
