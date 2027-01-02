import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

describe('@build-once-spa/docs-tooling root barrel', () => {
  it('re-exports pdf, tables, and skills APIs with zero runtime dependencies', async () => {
    const barrel: unknown = await import('../index.ts');
    assert.ok(typeof barrel === 'object' && barrel !== null);
    for (const sym of [
      'findChromeExecutable',
      'renderHtmlToPdf',
      'renderMarkdownToPdf',
      'parseCsvRows',
      'renderMarkdownTable',
      'formatJsonRecordsAsMarkdownTable',
      'csvToMarkdownTable',
      'readDocsToolingSkillsManifest',
      'resolveDocsToolingSkillPath',
    ]) {
      assert.equal(typeof Reflect.get(barrel, sym), 'function');
    }
    const pkg: unknown = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', '..', 'package.json'), 'utf8'));
    assert.equal(typeof pkg === 'object' && pkg !== null ? Reflect.get(pkg, 'name') : null, '@build-once-spa/docs-tooling');
    assert.deepEqual(typeof pkg === 'object' && pkg !== null ? Reflect.get(pkg, 'dependencies') : null, {});
  });
});
