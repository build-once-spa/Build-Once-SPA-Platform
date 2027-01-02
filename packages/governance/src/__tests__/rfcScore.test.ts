import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_RFC_SOURCE_CONFIG,
  RFC_SCORE_COMMENT_MARKER,
  dispatchGovernanceCli,
  formatRfcScoreMarkdown,
  formatRfcScoreSarif,
  loadRfcManifest,
  runRfcScore,
} from '../index.ts';
import type { RfcFetchLike } from '../index.ts';

const SAMPLE_MANIFEST = {
  schemaVersion: '1.0',
  version: 'v2.6',
  name: 'Test RFC Manifest',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    {
      id: 'RFC-001-TS-NO-ANY',
      rfc: 'RFC-001',
      section: '§10.4',
      title: 'Forbid explicit TypeScript any keyword',
      docUrl: 'https://example.com/rfc-001',
      tier: 'MUST',
      weight: 15,
      appliesTo: ['src/**/*.ts'],
      exclude: ['**/*.d.ts'],
      engine: 'ast',
      astRule: 'no-any',
      why: 'Explicit any disables type safety.',
      fixSuggestion: 'Replace any with unknown and a type guard.',
    },
    {
      id: 'RFC-001-MODULARITY-TARGET',
      rfc: 'RFC-001',
      section: '§5',
      title: 'Keep modules <= 10 LOC in test fixture',
      docUrl: 'https://example.com/rfc-001-loc',
      tier: 'SHOULD',
      weight: 8,
      appliesTo: ['src/**/*.ts'],
      engine: 'file-metric',
      metric: 'max-loc',
      threshold: 10,
      why: 'Small cohesive files review faster.',
      fixSuggestion: 'Split helper functions into sibling modules.',
    },
    {
      id: 'RFC-003-NO-WILDCARD-IAM',
      rfc: 'RFC-003',
      section: '§3.1',
      title: 'Forbid wildcard IAM actions',
      docUrl: 'https://example.com/rfc-003',
      tier: 'MUST',
      weight: 15,
      appliesTo: ['infra/**/*.ts'],
      engine: 'pattern',
      pattern: "actions\\s*:\\s*\\[\\s*'\\*'\\s*\\]",
      why: 'Wildcard IAM breaks least privilege.',
      fixSuggestion: 'Enumerate exact IAM actions.',
    },
    {
      id: 'RFC-001-PROBLEM-FIRST-DOCS',
      rfc: 'RFC-001',
      section: '§1',
      title: 'Problem-first documentation rubric',
      docUrl: 'https://example.com/rfc-001-docs',
      tier: 'SHOULD',
      weight: 4,
      appliesTo: ['docs/**/*.md'],
      engine: 'semantic',
      rubric: 'State concrete problems before solutions.',
      why: 'Problem-first docs clarify tradeoffs.',
      fixSuggestion: 'Add a short problem statement at the top.',
    },
  ],
};

function createTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rfc-score-test-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('rfcManifestLoader (injectable source & FM-1/FM-4 invariants)', () => {
  it('should default to bbcawodu/engineering-rfcs@v2.6 while allowing any custom repo/ref', async () => {
    let requestedUrl = '';
    const fetchImpl: RfcFetchLike = async (url) => {
      requestedUrl = url;
      return { ok: true, status: 200, text: async () => JSON.stringify(SAMPLE_MANIFEST) };
    };

    const defaultLoaded = await loadRfcManifest({ rootDir: process.cwd(), fetchImpl });
    assert.equal(defaultLoaded.sourceMode, 'remote');
    assert.equal(
      requestedUrl,
      `https://raw.githubusercontent.com/${DEFAULT_RFC_SOURCE_CONFIG.repo}/${DEFAULT_RFC_SOURCE_CONFIG.ref}/${DEFAULT_RFC_SOURCE_CONFIG.manifestPath}`,
    );

    await loadRfcManifest({
      rootDir: process.cwd(),
      rfcRepo: 'acme-corp/arch-rfcs',
      rfcRef: 'v3.1',
      manifestPath: 'policies/manifest.json',
      fetchImpl,
    });
    assert.equal(
      requestedUrl,
      'https://raw.githubusercontent.com/acme-corp/arch-rfcs/v3.1/policies/manifest.json',
    );
  });

  it('should reject floating refs (main) for hard-fail gates per FM-1 unless warnOnly is set', async () => {
    await assert.rejects(
      () => loadRfcManifest({ rootDir: process.cwd(), rfcRef: 'main' }),
      /FM-1/,
    );

    const warnLoaded = await loadRfcManifest({
      rootDir: process.cwd(),
      rfcRef: 'main',
      warnOnly: true,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(SAMPLE_MANIFEST),
      }),
    });
    assert.equal(warnLoaded.sourceMode, 'remote');
  });

  it('should fall back gracefully when offline and throw when strictRemote is enabled (FM-4)', async () => {
    const failingFetch = async () => {
      throw new Error('ECONNREFUSED');
    };

    const fallback = await loadRfcManifest({
      rootDir: process.cwd(),
      fetchImpl: failingFetch,
    });
    assert.equal(fallback.sourceMode, 'fallback');
    assert.ok(fallback.manifest.rules.length > 0);

    await assert.rejects(
      () => loadRfcManifest({
        rootDir: process.cwd(),
        strictRemote: true,
        fetchImpl: failingFetch,
      }),
      /Strict remote RFC manifest fetch failed/,
    );
  });
});

describe('runRfcScore (deterministic scoring, remediation, SARIF & FM-2 advisory)', () => {
  it('should score compliant changesets 100/100 and emit clean Markdown and SARIF', async () => {
    const repo = createTempRepo({
      'manifest.json': JSON.stringify(SAMPLE_MANIFEST),
      'src/ok.ts': 'export function add(a: number, b: number): number {\n  return a + b;\n}\n',
    });

    const report = await runRfcScore({
      rootDir: repo,
      rfcSource: 'manifest.json',
      files: ['src/ok.ts'],
      markdownOut: 'reports/score.md',
      sarifOut: 'reports/score.sarif',
    });

    assert.equal(report.ok, true);
    assert.equal(report.status, 'pass');
    assert.equal(report.score, 100);
    assert.equal(report.findings.length, 0);
    assert.ok(fs.readFileSync(path.join(repo, 'reports/score.md'), 'utf8').includes(RFC_SCORE_COMMENT_MARKER));
    const sarif = JSON.parse(fs.readFileSync(path.join(repo, 'reports/score.sarif'), 'utf8'));
    assert.equal(sarif.version, '2.1.0');
  });

  it('should fail on Tier 1 MUST violations across AST and pattern engines with exact fix suggestions', async () => {
    const repo = createTempRepo({
      'manifest.json': JSON.stringify(SAMPLE_MANIFEST),
      'src/bad.ts': 'export function parse(input: any): unknown {\n  return input;\n}\n',
      'infra/stack.ts': "export const policy = { actions: ['*'] };\n",
    });

    const report = await runRfcScore({
      rootDir: repo,
      rfcSource: 'manifest.json',
      files: ['src/bad.ts', 'infra/stack.ts'],
    });

    assert.equal(report.ok, false);
    assert.equal(report.status, 'fail');
    assert.equal(report.mustFindings, 2);
    assert.equal(report.score, 70);
    assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-TS-NO-ANY' && f.line === 1));
    assert.ok(report.findings.some((f) => f.ruleId === 'RFC-003-NO-WILDCARD-IAM' && f.line === 1));
    const md = formatRfcScoreMarkdown(report);
    assert.ok(md.includes('Suggested fix:'));
    assert.ok(formatRfcScoreSarif(report).includes('RFC-003-NO-WILDCARD-IAM'));
  });

  it('should warn when only SHOULD rules fail between failUnder and warnUnder thresholds', async () => {
    const longFile = Array.from({ length: 14 }, (_, i) => `export const n${i} = ${i};`).join('\n');
    const repo = createTempRepo({
      'manifest.json': JSON.stringify(SAMPLE_MANIFEST),
      'src/long.ts': `${longFile}\n`,
    });

    const report = await runRfcScore({
      rootDir: repo,
      rfcSource: 'manifest.json',
      files: ['src/long.ts'],
    });

    assert.equal(report.ok, true);
    assert.equal(report.status, 'warn');
    assert.equal(report.score, 92);
    assert.equal(report.shouldFindings, 1);
  });

  it('should keep --ai-advisory strictly non-blocking and fail open on upstream errors (FM-2)', async () => {
    const repo = createTempRepo({
      'manifest.json': JSON.stringify(SAMPLE_MANIFEST),
      'docs/guide.md': '# Guide\nJust use tool X.\n',
    });

    const withFinding = await runRfcScore({
      rootDir: repo,
      rfcSource: 'manifest.json',
      files: ['docs/guide.md'],
      aiAdvisory: true,
      aiToken: 'test-token',
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    findings: [
                      {
                        ruleId: 'RFC-001-PROBLEM-FIRST-DOCS',
                        file: 'docs/guide.md',
                        line: 1,
                        message: 'Missing problem statement before solution.',
                        fixSuggestion: 'Add a Problem section explaining why tool X is needed.',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
      }),
    });

    assert.equal(withFinding.ok, true);
    assert.equal(withFinding.score, 100);
    assert.equal(withFinding.advisoryFindings, 1);
    assert.equal(withFinding.findings[0]?.blocking, false);

    const failedOpen = await runRfcScore({
      rootDir: repo,
      rfcSource: 'manifest.json',
      files: ['docs/guide.md'],
      aiAdvisory: true,
      aiToken: 'test-token',
      fetchImpl: async () => ({ ok: false, status: 503, text: async () => 'unavailable' }),
    });
    assert.equal(failedOpen.ok, true);
    assert.ok(failedOpen.advisoryNote?.includes('FM-2'));
  });

  it('should detect both workspace package cycles and TS module import cycles via graph engine', async () => {
    const cycleManifest = {
      ...SAMPLE_MANIFEST,
      rules: [
        ...SAMPLE_MANIFEST.rules,
        {
          id: 'RFC-001-NO-CYCLES',
          rfc: 'RFC-001',
          section: '§5.2',
          title: 'Enforce acyclic DAG across packages and modules',
          docUrl: 'https://example.com/rfc-001-dag',
          tier: 'MUST',
          weight: 15,
          appliesTo: ['**/*.ts', 'packages/*/package.json'],
          engine: 'graph',
          graphRule: 'no-cycles',
          why: 'Cycles break topological publishing and layer isolation.',
          fixSuggestion: 'Extract shared contracts into a lower layer.',
        },
      ],
    };

    const repo = createTempRepo({
      'manifest.json': JSON.stringify(cycleManifest),
      'packages/a/package.json': JSON.stringify({ name: '@demo/a', dependencies: { '@demo/b': '^0.1.0' } }),
      'packages/b/package.json': JSON.stringify({ name: '@demo/b', dependencies: { '@demo/a': '^0.1.0' } }),
      'src/x.ts': "import { y } from './y.ts';\nexport const x = () => y();\n",
      'src/y.ts': "import { x } from './x.ts';\nexport const y = () => x();\n",
    });

    const report = await runRfcScore({
      rootDir: repo,
      rfcSource: 'manifest.json',
      files: ['packages/a/package.json', 'src/x.ts'],
    });

    assert.equal(report.ok, false);
    assert.equal(report.mustFindings, 2);
    assert.ok(report.findings.some((f) => f.message.includes('workspace-package')));
    assert.ok(report.findings.some((f) => f.message.includes('module-import')));
  });

  it('should dispatch rfc-score through the CLI router with markdown formatting', async () => {
    const repo = createTempRepo({
      'manifest.json': JSON.stringify(SAMPLE_MANIFEST),
      'src/clean.ts': 'export const ok = true;\n',
    });

    const res = await dispatchGovernanceCli(
      [
        'rfc-score',
        '--root',
        repo,
        '--rfc-source',
        'manifest.json',
        '--all',
        '--format',
        'markdown',
      ],
      { cwd: repo },
    );

    assert.equal(res.ok, true);
    assert.equal(res.statusCode, 200);
    assert.ok(res.rawText?.includes('RFC Compliance Scorecard'));
  });
});
