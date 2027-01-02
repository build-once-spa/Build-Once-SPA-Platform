import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { LITERAL_CENSUS_CLASS } from '../literalCensusEnums.ts';
import { formatLiteralCensusJson, formatLiteralCensusMarkdown } from '../literalCensusFormatter.ts';
import { runLiteralCensus } from '../literalCensusScanner.ts';

describe('literalCensusScanner', () => {
  it('scans repos, excludes tests/dist/node_modules, and maintains 100% accounting', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'literal-census-'));
    try {
      const srcDir = path.join(tmp, 'src');
      const distDir = path.join(tmp, 'dist');
      fs.mkdirSync(srcDir, { recursive: true });
      fs.mkdirSync(distDir, { recursive: true });

      fs.writeFileSync(path.join(srcDir, 'a.ts'), "const a = 'alpha'; const b = 'alpha'; const n = 42;\n");
      fs.writeFileSync(path.join(srcDir, 'a.test.ts'), "const ignored = 'should-not-count';\n");
      fs.writeFileSync(path.join(distDir, 'a.js'), "const ignoredDist = 'dist-ignored';\n");
      for (const excluded of [path.join(tmp, 'tests', 'helpers'), path.join(srcDir, '__fixtures__'), path.join(srcDir, '__mocks__')]) {
        fs.mkdirSync(excluded, { recursive: true });
        fs.writeFileSync(path.join(excluded, 'stub.ts'), "const excludedLiteral = 'must-not-count';\n");
      }

      const report = await runLiteralCensus({
        repos: [{ name: 'sample-repo', rootDir: tmp, commitSha: '12345678' }],
        topLimit: 5,
      });

      assert.equal(report.totals.repoCount, 1);
      assert.equal(report.totals.fileCount, 1);
      assert.equal(report.totals.totalLiterals, 3);
      assert.equal(report.totals.classSum, 3);
      assert.equal(report.totals.accountingComplete, true);
      assert.equal(report.repos[0]?.topRepeated[0]?.value, 'alpha');
      assert.equal(report.repos[0]?.topRepeated[0]?.occurrences, 2);

      const md = formatLiteralCensusMarkdown(report);
      assert.match(md, /100\.0% COMPLETE/);
      assert.match(md, /sample-repo/);

      const parsed = JSON.parse(formatLiteralCensusJson(report)) as { totals: { totalLiterals: number } };
      assert.equal(parsed.totals.totalLiterals, 3);

      const filtered = await runLiteralCensus({
        repos: [{ name: 'sample-repo', rootDir: tmp }],
        classFilter: [LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG],
      });
      assert.equal(filtered.repos[0]?.classes.length, 1);
      assert.equal(filtered.repos[0]?.classes[0]?.count, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
