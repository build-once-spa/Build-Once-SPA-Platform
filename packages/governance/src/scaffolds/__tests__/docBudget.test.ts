import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_DOC_BUDGET_CONFIG } from '../defaults.ts';
import { countMarkdownWords, evaluateDocBudget } from '../docBudget.ts';

describe('docBudget', () => {
  it('counts words accurately and flags Markdown files exceeding maxWords', () => {
    assert.equal(countMarkdownWords('   '), 0);
    assert.equal(countMarkdownWords('one two\nthree'), 3);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-doc-budget-'));
    try {
      fs.writeFileSync(path.join(dir, 'README.md'), 'short doc');
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'docs/long.md'), 'word '.repeat(25));

      const report = evaluateDocBudget(dir, DEFAULT_DOC_BUDGET_CONFIG, 10);
      assert.equal(report.ok, false);
      assert.equal(report.filesChecked, 2);
      assert.deepEqual(report.violations, [{ path: 'docs/long.md', words: 25, maxWords: 10 }]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
