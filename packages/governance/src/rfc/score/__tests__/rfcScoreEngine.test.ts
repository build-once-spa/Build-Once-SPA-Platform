import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runRfcScore } from '../rfcScoreEngine.ts';

describe('runRfcScore', () => {
  it('evaluates AST/pattern rules against a local manifest and respects warnOnly mode', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rfc-score-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/bad.ts'), 'export const x: any = 1;\n');
      fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
        schemaVersion: '1.0',
        version: 'v1.0',
        name: 'Local',
        defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
        rules: [{
          id: 'RFC-001-TS-NO-ANY',
          rfc: 'RFC-001',
          section: '§10.4',
          title: 'No any',
          docUrl: 'https://example.test',
          tier: 'MUST',
          weight: 15,
          appliesTo: ['src/**/*.ts'],
          engine: 'ast',
          astRule: 'no-any',
          why: 'No any',
          fixSuggestion: 'Use unknown',
        }],
      }));

      const failRes = await runRfcScore({
        rootDir: dir,
        rfcSource: 'manifest.json',
        files: ['src/bad.ts'],
      });
      assert.equal(failRes.ok, false);
      assert.equal(failRes.status, 'fail');
      assert.equal(failRes.mustFindings, 1);

      const warnRes = await runRfcScore({
        rootDir: dir,
        rfcSource: 'manifest.json',
        files: ['src/bad.ts'],
        warnOnly: true,
      });
      assert.equal(warnRes.ok, true);
      assert.equal(warnRes.status, 'warn');

      fs.mkdirSync(path.join(dir, 'guides'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'guides/book.md'), `${Array(20).fill('word').join(' ')}\n`);
      fs.writeFileSync(path.join(dir, 'word-manifest.json'), JSON.stringify({
        schemaVersion: '1.0',
        version: 'v1.0',
        name: 'WordBudget',
        defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
        rules: [{
          id: 'RFC-001-DOC-WORD-BUDGET',
          rfc: 'RFC-001',
          section: '§15.1',
          title: 'Word budget',
          docUrl: 'https://example.test',
          tier: 'SHOULD',
          weight: 4,
          appliesTo: ['**/*.md'],
          engine: 'file-metric',
          metric: 'max-words',
          threshold: 5,
          why: 'Atomic docs',
          fixSuggestion: 'Split doc',
        }],
      }));

      const excludedRes = await runRfcScore({
        rootDir: dir,
        rfcSource: 'word-manifest.json',
        files: ['guides/book.md'],
        docBudgetExcludeGlobs: ['guides/**/*.md'],
      });
      assert.equal(excludedRes.score, 100);
      assert.equal(excludedRes.findings.length, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
