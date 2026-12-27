import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkLivingPackageDocsSync } from '../livingDocsSyncCheck.ts';

function writeTree(files: Record<string, string>): string {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'living-docs-'));

  for (const [relPath, content] of Object.entries(files)) {
    const absPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, 'utf8');
  }

  return rootDir;
}

describe('checkLivingPackageDocsSync (RFC-001-LIVING-PACKAGE-DOCS-SYNC)', () => {
  it('flags broken relative Markdown links in README.md and docs/architecture.md', () => {
    const rootDir = writeTree({
      'package.json': JSON.stringify({ name: 'root-monorepo', private: true }),
      'README.md': [
        '# Workspace',
        'See [Architecture](docs/architecture.md#overview) and [Missing](docs/missing.md).',
        '',
      ].join('\n'),
      'docs/architecture.md': [
        '# Architecture',
        'Check [Runbook](./runbook.md) or [External](https://example.com/nope).',
        '```md',
        '[Ignored In Fence](does/not/exist.md)',
        '```',
        'Inline `[Ignored Inline](nope.md)` and [Email](mailto:hi@example.com) and [Anchor](#top).',
        '',
      ].join('\n'),
    });

    const hits = checkLivingPackageDocsSync(rootDir);
    assert.equal(hits.length, 2);
    assert.match(hits[0] ?? '', /^README\.md:2: broken relative Markdown link "docs\/missing\.md" \(RFC-001-LIVING-PACKAGE-DOCS-SYNC\)$/);
    assert.match(hits[1] ?? '', /^docs\/architecture\.md:2: broken relative Markdown link "\.\/runbook\.md" \(RFC-001-LIVING-PACKAGE-DOCS-SYNC\)$/);
  });

  it('flags non-private packages whose README omits public subpaths or named exports', () => {
    const rootDir = writeTree({
      'packages/widget/package.json': JSON.stringify({
        name: '@acme/widget',
        exports: { '.': './dist/index.js', './theme': './dist/theme.js' },
      }),
      'packages/widget/README.md': '# Widget\nJust a short overview without API symbols.\n',
      'packages/widget/src/index.ts': 'export function mountWidget(): void {}\nexport const VERSION = "1.0.0";\n',
    });

    const hits = checkLivingPackageDocsSync(rootDir);
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /^packages\/widget\/README\.md:1:.*RFC-001-LIVING-PACKAGE-DOCS-SYNC\)$/);
  });

  it('passes when package README documents subpaths or primary runtime exports and links exist', () => {
    const rootDir = writeTree({
      'packages/widget/package.json': JSON.stringify({
        name: '@acme/widget',
        exports: { '.': './dist/index.js', './theme': './dist/theme.js' },
      }),
      'packages/widget/README.md': [
        '# Widget',
        'Import `mountWidget` or use `@acme/widget/theme`.',
        'Read [Guide](docs/guide.md#usage) or [FileLink](file:///tmp/demo).',
        '',
      ].join('\n'),
      'packages/widget/docs/guide.md': '# Guide\nUsage notes.\n',
      'packages/widget/src/index.ts': 'export function mountWidget(): void {}\n',
    });

    assert.deepEqual(checkLivingPackageDocsSync(rootDir), []);
  });

  it('skips export coverage for private packages unless requireExportCoverage or API section is present', () => {
    const rootDir = writeTree({
      'packages/internal-app/package.json': JSON.stringify({ name: '@acme/internal-app', private: true }),
      'packages/internal-app/README.md': '# Internal App\nRuns the internal service.\n',
      'packages/internal-app/src/index.ts': 'export const startServer = (): void => {};\n',
      'packages/internal-documented/package.json': JSON.stringify({ name: '@acme/internal-documented', private: true }),
      'packages/internal-documented/README.md': '# Internal Tool\n\n## Public API\nComing soon.\n',
      'packages/internal-documented/src/index.ts': 'export { runJob } from "./job.ts";\n',
    });

    const defaultHits = checkLivingPackageDocsSync(rootDir);
    assert.equal(defaultHits.length, 1);
    assert.match(defaultHits[0] ?? '', /^packages\/internal-documented\/README\.md:1:.*RFC-001-LIVING-PACKAGE-DOCS-SYNC\)$/);

    const strictHits = checkLivingPackageDocsSync(rootDir, { requireExportCoverage: true });
    assert.equal(strictHits.length, 2);
  });

  it('respects allowedFiles and skips node_modules and dist* directories', () => {
    const rootDir = writeTree({
      'packages/node_modules/ignored/package.json': JSON.stringify({ name: 'ignored' }),
      'packages/node_modules/ignored/README.md': '[Broken](missing.md)\n',
      'packages/dist-tmp/ignored/package.json': JSON.stringify({ name: 'dist-ignored' }),
      'packages/dist-tmp/ignored/README.md': '[Broken](missing.md)\n',
      'packages/exempt/package.json': JSON.stringify({ name: '@acme/exempt' }),
      'packages/exempt/README.md': '[Broken](missing.md)\n',
      'packages/exempt/src/index.ts': 'export type Config = { ok: boolean };\n',
    });

    const hits = checkLivingPackageDocsSync(rootDir, {
      allowedFiles: new Set(['packages/exempt/README.md']),
    });
    assert.deepEqual(hits, []);
  });
});
