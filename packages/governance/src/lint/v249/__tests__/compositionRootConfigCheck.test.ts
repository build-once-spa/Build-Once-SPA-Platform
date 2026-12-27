import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkCompositionRootDefaults } from '../compositionRootConfigCheck.ts';

function writeFixtureFiles(files: Record<string, string>): { rootDir: string; tsFiles: string[] } {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'comp-root-'));
  const tsFiles: string[] = [];

  for (const [relPath, content] of Object.entries(files)) {
    const absPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, 'utf8');
    if (relPath.endsWith('.ts')) tsFiles.push(absPath);
  }

  return { rootDir, tsFiles };
}

describe('checkCompositionRootDefaults (RFC-004-COMPOSITION-ROOT-DEFAULTS)', () => {
  it('flags direct process.env reads and hardcoded repo slugs in src/lib/helper.ts', () => {
    const { rootDir, tsFiles } = writeFixtureFiles({
      'src/lib/helper.ts': [
        "export const token = process.env.API_TOKEN ?? '';",
        "export const alt = process['env'].MODE;",
        "export const repo = 'bbcawodu/engineering-rfcs';",
        'export const platform = `https://github.com/build-once-spa/Build-Once-SPA-Platform`;',
        '',
      ].join('\n'),
    });

    const hits = checkCompositionRootDefaults(ts, rootDir, tsFiles);
    assert.equal(hits.length, 4);
    assert.match(hits[0] ?? '', /^src\/lib\/helper\.ts:1:.*RFC-004-COMPOSITION-ROOT-DEFAULTS\)$/);
    assert.match(hits[1] ?? '', /^src\/lib\/helper\.ts:2:.*RFC-004-COMPOSITION-ROOT-DEFAULTS\)$/);
    assert.match(hits[2] ?? '', /^src\/lib\/helper\.ts:3:.*bbcawodu\/engineering-rfcs.*RFC-004-COMPOSITION-ROOT-DEFAULTS\)$/);
    assert.match(hits[3] ?? '', /^src\/lib\/helper\.ts:4:.*build-once-spa\/Build-Once-SPA-Platform.*RFC-004-COMPOSITION-ROOT-DEFAULTS\)$/);
  });

  it('passes for composition roots, config/defaults, cli/main, *.config.ts, and tests', () => {
    const { rootDir, tsFiles } = writeFixtureFiles({
      'src/config/defaults.ts': [
        "export const repo = 'bbcawodu/engineering-rfcs';",
        "export const token = process.env.API_TOKEN ?? '';",
        '',
      ].join('\n'),
      'src/cli/main.ts': "export const mode = process.env.NODE_ENV ?? 'production';\n",
      'src/app.config.ts': "export const slug = 'build-once-spa/Build-Once-SPA-Platform';\n",
      'src/env/load.ts': "export const port = process.env.PORT ?? '3000';\n",
      'src/scaffolds/defaults.ts': "export const base = 'bbcawodu/engineering-rfcs';\n",
      'src/lib/__tests__/helper.test.ts': [
        "export const envVal = process.env.TEST_FLAG;",
        "export const repo = 'bbcawodu/engineering-rfcs';",
        '',
      ].join('\n'),
    });

    assert.deepEqual(checkCompositionRootDefaults(ts, rootDir, tsFiles), []);
  });

  it('respects allowedFiles and rfc-allow suppression comments', () => {
    const { rootDir, tsFiles } = writeFixtureFiles({
      'src/lib/allowlisted.ts': "export const v = process.env.SECRET ?? 'bbcawodu/engineering-rfcs';\n",
      'src/lib/annotated.ts': [
        '// rfc-allow RFC-004-COMPOSITION-ROOT-DEFAULTS: legacy adapter bridge until v2',
        "export const v = process.env.LEGACY_FLAG ?? '';",
        '// rfc-allow RFC-004-COMPOSITION-ROOT-DEFAULTS: default upstream catalog ref',
        "export const r = 'bbcawodu/engineering-rfcs';",
        '',
      ].join('\n'),
    });

    const hits = checkCompositionRootDefaults(ts, rootDir, tsFiles, {
      allowedFiles: new Set(['src/lib/allowlisted.ts']),
    });
    assert.deepEqual(hits, []);
  });

  it('rejects rfc-allow without a reason and supports custom patterns', () => {
    const { rootDir, tsFiles } = writeFixtureFiles({
      'src/lib/badAllow.ts': [
        '// rfc-allow RFC-004-COMPOSITION-ROOT-DEFAULTS:',
        "export const custom = 'acme/private-fork';",
        '',
      ].join('\n'),
    });

    const hits = checkCompositionRootDefaults(ts, rootDir, tsFiles, {
      forbiddenRepoPatterns: ['acme/private-fork'],
    });
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /^src\/lib\/badAllow\.ts:2:.*acme\/private-fork.*RFC-004-COMPOSITION-ROOT-DEFAULTS\)$/);
  });
});
