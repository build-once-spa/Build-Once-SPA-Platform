import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { evaluatePolyglotAndSarifFindings } from '../scoreBridge.ts';

describe('evaluatePolyglotAndSarifFindings', () => {
  it('skips polyglot scan for default TypeScript without strictness and evaluates Python + SARIF when requested', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-score-bridge-'));
    try {
      fs.writeFileSync(path.join(dir, 'app.py'), 'def run():\n    eval("1")\n');
      fs.writeFileSync(path.join(dir, 'ext.sarif'), JSON.stringify({
        runs: [{ tool: { driver: { name: 'pyright' } }, results: [{ ruleId: 'reportGeneralTypeIssues', level: 'error' }] }],
      }));

      const skipped = evaluatePolyglotAndSarifFindings(['app.py'], { rootDir: dir }, false);
      assert.equal(skipped.findings.length, 0);
      assert.equal(skipped.sarifFindingsCount, 0);

      const evaluated = evaluatePolyglotAndSarifFindings(
        ['app.py', 'missing.py'],
        {
          rootDir: dir,
          target: { language: 'python' },
          typingStrictness: 1,
          sarifIn: ['ext.sarif'],
        },
        false,
      );
      assert.equal(evaluated.sarifFindingsCount, 1);
      assert.ok(evaluated.findings.some((f) => f.ruleId === 'POLY-PY-NO-UNSAFE-EXEC'));
      assert.ok(evaluated.findings.some((f) => f.ruleId === 'pyright:reportGeneralTypeIssues'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
