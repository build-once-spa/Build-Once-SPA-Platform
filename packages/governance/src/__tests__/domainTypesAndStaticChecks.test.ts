import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_STRUCTURE_CONFIG,
  runRfcLint,
  runRfcScore,
} from '../index.ts';

function writeTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-static-mech-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }

  return dir;
}

const STRICT_TSCONFIG = JSON.stringify({
  compilerOptions: {
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noImplicitReturns: true,
    noPropertyAccessFromIndexSignature: true,
    verbatimModuleSyntax: true,
  },
});

const OPTION2_MANIFEST = JSON.stringify({
  schemaVersion: '1.1',
  version: 'v2.48',
  name: 'Option 2 Mechanical Promotion Manifest',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    {
      id: 'RFC-001-DOMAIN-TYPE-MODULES', rfc: 'RFC-001', section: '§7.1', tier: 'SHOULD', weight: 4,
      title: 'Domain type modules', docUrl: 'https://example.com/domain-types',
      appliesTo: ['**'], exclude: ['**/*.d.ts', '**/__tests__/**', 'tests/**'],
      engine: 'ast', astRule: 'domain-type-modules',
      why: 'Leaf type modules avoid cycles.', fixSuggestion: 'Use types.ts or types/.',
    },
    {
      id: 'RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST', rfc: 'RFC-001', section: '§7.9', tier: 'SHOULD', weight: 4,
      title: 'Runtime version floor', docUrl: 'https://example.com/runtime-floor',
      appliesTo: ['.nvmrc', 'package.json'],
      engine: 'ast', astRule: 'runtime-version-floor',
      why: 'Keep .nvmrc and engines aligned.', fixSuggestion: 'Match .nvmrc and engines.node.',
    },
    {
      id: 'RFC-001-WORKFLOW-STAGE-DAG', rfc: 'RFC-001', section: '§10.4.1', tier: 'MUST', weight: 10,
      title: 'Workflow stage DAG', docUrl: 'https://example.com/dag',
      appliesTo: ['.github/workflows/**/*.yml', '.github/workflows/**/*.yaml'],
      engine: 'ast', astRule: 'workflow-stage-dag',
      why: 'Gate deploy jobs on verify jobs.', fixSuggestion: 'Declare needs: [verify].',
    },
    {
      id: 'RFC-001-DIRECTORY-LANDING-README', rfc: 'RFC-001', section: '§15.6', tier: 'SHOULD', weight: 4,
      title: 'Directory landing README', docUrl: 'https://example.com/readme',
      appliesTo: ['**'], exclude: ['**/node_modules/**', '**/dist/**'],
      engine: 'ast', astRule: 'directory-landing-readme',
      why: 'Index curated docs and package roots.', fixSuggestion: 'Add README.md.',
    },
    {
      id: 'RFC-001-DOC-WORD-BUDGET', rfc: 'RFC-001', section: '§15.1', tier: 'SHOULD', weight: 4,
      title: 'Markdown word budget', docUrl: 'https://example.com/words',
      appliesTo: ['**/*.md'], exclude: ['**/CHANGELOG.md'],
      engine: 'file-metric', metric: 'max-words', threshold: 20,
      why: 'Keep Markdown concise.', fixSuggestion: 'Split oversized docs.',
    },
  ],
});

describe('domain type modules & static RFC-001 mechanical checks', () => {
  it('enforces domainTypePurity, noEmptyTypeModules, noAdHocTypesFiles, and requireTypeBarrelReExport', async () => {
    const badDir = writeTempRepo({
      'tsconfig.json': STRICT_TSCONFIG,
      '.nvmrc': '22.18.0\n',
      'package.json': JSON.stringify({ name: 'bad-repo', engines: { node: '>=22.18.0' } }),
      'src/state/types.ts': "import { helper } from './helper.ts';\n/** State entity contract. */\nexport interface Foo { id: string }\nexport const bad = helper;\n",
      'src/state/helper.ts': 'export const helper = 1;\n',
      'src/state/index.ts': "export { helper } from './helper.ts';\n",
      'src/empty/types.ts': '// placeholder comment only\n',
      'src/empty/index.ts': "export type * from './types.ts';\n",
      'src/api/legacyTypes.ts': '/** Legacy DTO contract. */\nexport interface ApiDto { ok: boolean }\n',
      'src/api/index.ts': "export type { ApiDto } from './legacyTypes.ts';\n",
    });

    try {
      const enforce = await runRfcLint({
        rootDir: badDir,
        structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' },
      });
      assert.equal(enforce.ok, false);
      assert.ok(enforce.violations.some((v) => v.includes('src/state/types.ts') && v.includes('RFC-001-DOMAIN-TYPE-MODULES')));
      assert.ok(enforce.violations.some((v) => v.includes('src/empty/types.ts') && v.includes('empty boilerplate')));
      assert.ok(enforce.violations.some((v) => v.includes('src/api/legacyTypes.ts') && v.includes('ad-hoc *Types.ts')));
      assert.ok(enforce.violations.some((v) => v.includes('src/state/index.ts') && v.includes('should re-export ./types.ts')));

      const audit = await runRfcLint({
        rootDir: badDir,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'audit',
          allowedFiles: ['src/api/legacyTypes.ts'],
        },
      });
      assert.equal(audit.ok, true);
      assert.equal(audit.warnings?.some((w) => w.includes('src/api/legacyTypes.ts')), false);
    } finally {
      fs.rmSync(badDir, { recursive: true, force: true });
    }
  });

  it('passes clean leaf type modules, aligned runtime floor, DAG workflows, and landing READMEs', async () => {
    const goodDir = writeTempRepo({
      'tsconfig.json': STRICT_TSCONFIG,
      '.nvmrc': '22.18.0\n',
      'package.json': JSON.stringify({ name: 'clean-repo', engines: { node: '>=22.18.0' } }),
      '.github/workflows/ci.yml': 'name: CI\non: [push]\njobs:\n  verify:\n    runs-on: ubuntu-latest\n  deploy:\n    needs: [verify]\n    runs-on: ubuntu-latest\n',
      '.github/workflows/reusable-deploy.yml': 'name: Reusable\non: workflow_call\njobs:\n  deploy:\n    runs-on: ubuntu-latest\n',
      'docs/README.md': '# Docs Hub\n',
      'docs/guide.md': '# Guide\n\nShort guide.\n',
      'packages/core/package.json': JSON.stringify({ name: '@acme/core' }),
      'packages/core/README.md': '# Core\n',
      'packages/core/src/index.ts': "export type * from './types/index.ts';\n",
      'packages/core/src/types/model.ts': '/** Core domain model contract. */\nexport interface Model { readonly id: string; }\n',
      'packages/core/src/types/index.ts': "export type { Model } from './model.ts';\n",
    });

    try {
      const lint = await runRfcLint({
        rootDir: goodDir,
        structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' },
      });
      assert.equal(lint.ok, true, `Unexpected violations: ${lint.violations.join('; ')}`);
      assert.deepEqual(lint.violations, []);
    } finally {
      fs.rmSync(goodDir, { recursive: true, force: true });
    }
  });

  it('wires runtimeVersionFloor, workflowStageDag, directoryLandingReadmes, and max-words through runRfcScore', async () => {
    const repoDir = writeTempRepo({
      'manifest.json': OPTION2_MANIFEST,
      'tsconfig.json': STRICT_TSCONFIG,
      '.nvmrc': '22.18.0\n',
      'package.json': JSON.stringify({ name: 'drift-repo', engines: { node: '>=20.0.0' } }),
      '.github/workflows/release.yml': 'name: Bad DAG\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n  deploy:\n    runs-on: ubuntu-latest\n',
      'docs/guide.md': `${'word '.repeat(25)}\n`,
      'docs/extra.md': '# Extra\n',
      'packages/cli/package.json': JSON.stringify({ name: '@acme/cli' }),
      'src/domain/types.ts': 'export const runtimeLeak = 42;\n',
      'src/domain/index.ts': "export type { Foo } from './types.ts';\n",
      'src/domain/__tests__/README.md': '# Test Boilerplate\n',
    });

    try {
      const report = await runRfcScore({
        rootDir: repoDir,
        rfcSource: path.join(repoDir, 'manifest.json'),
        allFiles: true,
        lintOptions: {
          structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' },
        },
      });

      assert.equal(report.ok, false);
      assert.equal(report.mechanicalRulesTotal, 5);
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-DOMAIN-TYPE-MODULES'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-WORKFLOW-STAGE-DAG'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-DIRECTORY-LANDING-README' && f.file === 'docs'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-DIRECTORY-LANDING-README' && f.file === 'packages/cli'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-DIRECTORY-LANDING-README' && f.file === 'src/domain/__tests__/README.md'));
      assert.ok(report.findings.some((f) => f.ruleId === 'RFC-001-DOC-WORD-BUDGET'));
    } finally {
      fs.rmSync(repoDir, { recursive: true, force: true });
    }
  });
});
