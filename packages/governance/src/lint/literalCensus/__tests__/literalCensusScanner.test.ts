import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { LITERAL_CENSUS_CLASS, TEMPLATE_CENSUS_CLASS } from '../literalCensusEnums.ts';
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

  it('promotes repeated template skeletons across >= 2 files and reports top skeletons and head prefixes', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'literal-census-tpl-'));
    try {
      const srcDir = path.join(tmp, 'src');
      fs.mkdirSync(srcDir, { recursive: true });

      fs.writeFileSync(
        path.join(srcDir, 'a.ts'),
        [
          'const h = `Bearer ${tok}`;',
          'const msg = `User ${id} not found`;',
          'const glue = `${dir}/${name}`;',
          'const oneOff = `Unique message ${x}`;',
          'const hit = rel.includes(".test.");',
          'const ext = ".test.ts";',
        ].join('\n'),
      );
      fs.writeFileSync(
        path.join(srcDir, 'b.ts'),
        [
          'const h2 = `Bearer ${otherTok}`;',
          'const msg2 = `User ${uid} not found`;',
          'const glue2 = `${root}/${file}`;',
        ].join('\n'),
      );

      const report = await runLiteralCensus({
        repos: [{ name: 'tpl-repo', rootDir: tmp, commitSha: 'abcdef12' }],
        topLimit: 5,
      });

      const repo = report.repos[0];
      assert.ok(repo);
      assert.equal(repo.templateExpressionCount, 7);
      assert.equal(repo.structuredTemplateCount, 4);
      assert.equal(repo.templateProseOrGlueCount, 3);
      assert.equal(repo.templateAccountingComplete, true);
      assert.equal(report.totals.templateAccountingComplete, true);
      assert.equal(
        report.totals.structuredTemplateCount + report.totals.templateProseOrGlueCount,
        report.totals.templateExpressionCount,
      );

      assert.equal(repo.topRepeatedTemplates.length, 3);
      const promoted = repo.topRepeatedTemplates.find((t) => t.skeleton === 'User ${...} not found');
      assert.ok(promoted);
      assert.equal(promoted.templateClass, TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE);
      assert.equal(promoted.fileCount, 2);
      assert.equal(promoted.occurrences, 2);

      const glueEntry = repo.topRepeatedTemplates.find((t) => t.skeleton === '${...}/${...}');
      assert.ok(glueEntry);
      assert.equal(glueEntry.templateClass, TEMPLATE_CENSUS_CLASS.TEMPLATE_PROSE_OR_GLUE);

      assert.equal(repo.topRepeatedTemplateHeads.length, 2);
      assert.ok(repo.topRepeatedTemplateHeads.some((h) => h.headPrefix === 'Bearer ' && h.fileCount === 2));
      assert.ok(repo.topRepeatedTemplateHeads.some((h) => h.headPrefix === 'User ' && h.fileCount === 2));

      const md = formatLiteralCensusMarkdown(report);
      assert.match(md, /Top Repeated Template Skeletons \(>= 2 Files\)/);
      assert.match(md, /Top Repeated TemplateHead Prefixes \(>= 2 Files\)/);
      assert.match(md, /Delimited Stem Clusters/);
      assert.match(md, /Predicate Framed Call-Site Hits/);
      assert.match(md, /User \$\{\.\.\.\} not found/);

      const parsed = JSON.parse(formatLiteralCensusJson(report)) as {
        totals: { templateAccountingComplete: boolean; structuredTemplateCount: number };
        repos: {
          topRepeatedTemplates: unknown[];
          topRepeatedTemplateHeads: unknown[];
          delimitedStemClusters: { stem: string; variants: string[] }[];
          predicateFramedHits: { method: string; literal: string }[];
        }[];
      };
      assert.equal(parsed.totals.templateAccountingComplete, true);
      assert.equal(parsed.totals.structuredTemplateCount, 4);
      assert.equal(parsed.repos[0]?.topRepeatedTemplates.length, 3);
      assert.equal(parsed.repos[0]?.topRepeatedTemplateHeads.length, 2);
      assert.equal(parsed.repos[0]?.delimitedStemClusters[0]?.stem, 'test');
      assert.deepEqual(parsed.repos[0]?.delimitedStemClusters[0]?.variants, ['.test.', '.test.ts']);
      assert.equal(parsed.repos[0]?.predicateFramedHits[0]?.literal, '.test.');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
