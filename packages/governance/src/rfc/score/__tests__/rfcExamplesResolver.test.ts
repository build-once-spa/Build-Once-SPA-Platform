import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { formatCompactRfcScore } from '#cli/core/compactFormatter.ts';
import { extractRuleExampleSection, parseExamplesRef } from '../rfcExamplesParser.ts';
import { createExamplesCache, resolveRuleExamples } from '../rfcExamplesResolver.ts';
import { runRfcScore } from '../rfcScoreEngine.ts';
import { formatRfcScoreMarkdown } from '../rfcScoreFormatters.ts';

describe('rfcExamplesResolver and rfc-score grounding', () => {
  it('parses examplesRef and extracts Bad/Good sections without tripping on fenced headings', () => {
    assert.deepEqual(parseExamplesRef('examples/rfc-001.md#rfc-001-ts-no-any'), {
      filePath: 'examples/rfc-001.md',
      anchor: 'rfc-001-ts-no-any',
    });
    assert.deepEqual(parseExamplesRef('examples/rfc-001.md', 'RFC-001-TS-NO-ANY'), {
      filePath: 'examples/rfc-001.md',
      anchor: 'RFC-001-TS-NO-ANY',
    });
    assert.equal(parseExamplesRef(''), null);

    const md = [
      '## RFC-001-TS-NO-ANY',
      '',
      '**Counter-Example (Bad):**',
      '```md',
      '## Fake heading inside fence',
      'const x: any = 1;',
      '```',
      '',
      '**Example (Good):**',
      '```ts',
      'const x: unknown = 1;',
      '```',
      '',
      '## NEXT-RULE',
      'Other.',
    ].join('\n');

    const extracted = extractRuleExampleSection(md, 'rfc-001-ts-no-any');
    assert.ok(extracted !== null);
    assert.match(extracted.badSnippet ?? '', /Fake heading inside fence/);
    assert.match(extracted.goodSnippet ?? '', /const x: unknown = 1/);
  });

  it('caches remote example fetches and enriches rfc-score semantic prompts + markdown remediation', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ex-score-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'rules'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'examples'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/bad.ts'), 'export const x: any = 1;\n');
      fs.writeFileSync(
        path.join(dir, 'examples/rfc-001.md'),
        [
          '## RFC-001-TS-NO-ANY',
          '**Counter-Example (Bad):**',
          '```ts',
          'const bad: any = 1;',
          '```',
          '**Example (Good):**',
          '```ts',
          'const good: unknown = 1;',
          '```',
          '',
          '## RFC-001-SEMANTIC',
          '**Counter-Example (Bad):**',
          '```ts',
          'function doAll() {}',
          '```',
          '**Example (Good):**',
          '```ts',
          'function parse() {}',
          '```',
        ].join('\n'),
      );
      fs.writeFileSync(
        path.join(dir, 'rules/manifest.json'),
        JSON.stringify({
          schemaVersion: '1.0',
          version: 'v1.0',
          name: 'Local',
          defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
          rules: [
            {
              id: 'RFC-001-TS-NO-ANY', rfc: 'RFC-001', section: '§10.4', title: 'No any',
              docUrl: 'https://example.test', tier: 'MUST', weight: 15,
              appliesTo: ['src/**/*.ts'], engine: 'ast', astRule: 'no-any',
              why: 'No any', fixSuggestion: 'Use unknown',
              examplesRef: 'examples/rfc-001.md#rfc-001-ts-no-any',
            },
            {
              id: 'RFC-001-SEMANTIC', rfc: 'RFC-001', section: '§10.1', title: 'Cohesion',
              docUrl: 'https://example.test', tier: 'SHOULD', weight: 5,
              appliesTo: ['src/**/*.ts'], engine: 'semantic',
              rubric: 'Keep modules cohesive',
              why: 'Cohesion', fixSuggestion: 'Split module',
              examplesRef: 'examples/rfc-001.md#rfc-001-semantic',
            },
          ],
        }),
      );

      let capturedPrompt = '';
      const report = await runRfcScore({
        rootDir: dir,
        rfcSource: 'rules/manifest.json',
        files: ['src/bad.ts'],
        aiAdvisory: true,
        aiToken: 'test-token',
        fetchImpl: async (_url, init) => {
          capturedPrompt = init?.body ?? '';
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ choices: [{ message: { content: '{"findings":[]}' } }] }),
          };
        },
      });

      assert.match(capturedPrompt, /function doAll\(\)/);
      assert.match(capturedPrompt, /function parse\(\)/);

      const mustFinding = report.findings.find((f) => f.ruleId === 'RFC-001-TS-NO-ANY');
      assert.ok(mustFinding?.exampleRemediation);
      assert.match(mustFinding.exampleRemediation.badSnippet ?? '', /const bad: any = 1/);
      assert.match(mustFinding.exampleRemediation.goodSnippet ?? '', /const good: unknown = 1/);

      const md = formatRfcScoreMarkdown(report);
      assert.match(md, /\*\*Counter-Example \(Bad\):\*\*/);
      assert.match(md, /\*\*Example \(Good\):\*\*/);

      const compact = formatCompactRfcScore(report);
      assert.doesNotMatch(compact, /Counter-Example/);

      let fetchCount = 0;
      const cache = createExamplesCache();
      const ctx = {
        rootDir: dir,
        manifestSourceMode: 'remote' as const,
        rfcRepo: 'org/rfcs',
        rfcRef: 'v1.0',
        cache,
        fetchImpl: async () => {
          fetchCount += 1;
          return {
            ok: true,
            status: 200,
            text: async () => '## R-1\n**Example (Good):**\n```ts\n1\n```\n## R-2\n**Example (Good):**\n```ts\n2\n```',
          };
        },
      };
      const r1 = await resolveRuleExamples('examples/remote.md#r-1', 'R-1', ctx);
      const r2 = await resolveRuleExamples('examples/remote.md#r-2', 'R-2', ctx);
      assert.equal(r1.ok, true);
      assert.equal(r2.ok, true);
      assert.equal(fetchCount, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
