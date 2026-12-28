import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { DEFAULT_STRUCTURE_CONFIG } from '../config/defaults/lintDefaults.ts';
import { runRfcScore } from '../rfc/score/rfcScoreEngine.ts';

const LOCAL_MANIFEST = path.resolve(import.meta.dirname, '../../../../../engineering-rfcs/rules/rfc-manifest.json');
const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeMinimalTsConfig(dir: string): void {
  fs.writeFileSync(
    path.join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        noImplicitReturns: true,
        noPropertyAccessFromIndexSignature: true,
        verbatimModuleSyntax: true,
      },
    }),
  );
}

after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

describe('v2.49 manifest mechanical rules integration', () => {
  it('flags all 10 v2.49 mechanical rules against local engineering-rfcs v2.49 manifest', async (t) => {
    if (!fs.existsSync(LOCAL_MANIFEST)) {
      t.skip('Sibling engineering-rfcs manifest unavailable in isolated checkout');
      return;
    }

    const dir = makeTempDir('v249-manifest-fail-');
    writeMinimalTsConfig(dir);
    fs.writeFileSync(path.join(dir, '.nvmrc'), '24.2.0\n');
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
      name: 'demo-pkg',
      version: '1.0.0',
      engines: { node: '>=24.0.0' },
      exports: { '.': './src/index.ts', './extra': './src/extra.ts' },
    }));
    fs.writeFileSync(path.join(dir, 'README.md'), '# Demo\n\nSee [Missing](docs/missing.md) and `https://github.com/example/repo` and ![Shot](docs/missing.png)\n');
    fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '# Handoff\n\nUpdated: 2020-01-01\n\n## Merge Queue\nMerge platform first then consumers.\n');
    fs.mkdirSync(path.join(dir, '.github', 'ISSUE_TEMPLATE'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.github', 'ISSUE_TEMPLATE', 'bug.yml'), 'name: Bug\nassignees:\n  - alice\n');
    fs.mkdirSync(path.join(dir, 'src', 'core', 'deep'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'index.ts'), 'export function mainExport(): number { return 1; }\n');
    fs.writeFileSync(path.join(dir, 'src', 'core', 'index.ts'), "export * from './worker.ts';\n");
    fs.writeFileSync(path.join(dir, 'src', 'core', 'deep', 'index.ts'), "export * from './helper.ts';\n");
    fs.writeFileSync(
      path.join(dir, 'src', 'core', 'deep', 'helper.ts'),
      "import { mainExport } from '../../index.ts';\n// rfc-allow RFC-001-NO-CONTROLLER-ENV: intentional\nexport const repo = 'bbcawodu/engineering-rfcs';\nexport function run(): number { return mainExport() + (process.env['PORT'] ? 1 : 0); }\n",
    );

    const report = await runRfcScore({
      rootDir: dir,
      rfcSource: LOCAL_MANIFEST,
      allFiles: true,
      lintOptions: {
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'enforce',
          sourceRoots: ['src'],
          requireMirroredUnitTests: true,
          coverageScopeAudit: true,
          coverageIncludes: ['src/core/*.ts'],
          subpathAbsoluteImports: true,
          compositionRootDefaults: true,
          livingDocsSync: true,
          handoffFreshness: true,
          assignAtStart: true,
          clickableReferences: true,
          explicitMergeQueues: true,
          livingVisualDocs: true,
        },
      },
    });

    const ids = new Set(report.findings.map((f) => f.ruleId));
    assert.match(report.manifestVersion, /^v2\.(?:49|[5-9]\d|\d{3,})$/);
    for (const expectedId of [
      'RFC-001-GRANULAR-COLOCATED-UNIT-TESTS',
      'RFC-001-COVERAGE-SCOPE-COMPLETENESS',
      'RFC-001-SUBPATH-ABSOLUTE-IMPORTS',
      'RFC-004-COMPOSITION-ROOT-DEFAULTS',
      'RFC-001-LIVING-PACKAGE-DOCS-SYNC',
      'RFC-006-HANDOFF-LEDGER',
      'RFC-001-ASSIGN-AT-WORK-START',
      'RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES',
      'RFC-004-CLICKABLE-REFERENCE-HYGIENE',
      'RFC-005-LIVING-VISUAL-DOCS',
    ]) {
      assert.ok(ids.has(expectedId), `Expected rule ${expectedId} in findings, got: ${[...ids].join(', ')}`);
    }
  });
});
