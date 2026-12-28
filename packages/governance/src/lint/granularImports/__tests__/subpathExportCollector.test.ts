import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectExportedSymbolsFromEntry } from '../subpathExportCollector.ts';

function writeFiles(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-subpath-collect-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('collectExportedSymbolsFromEntry', () => {
  it('collects direct, named, type, wildcard, and #import re-exports while guarding cycles', () => {
    const dir = writeFiles({
      'package.json': JSON.stringify({
        name: '@scope/demo',
        imports: { '#internal/*': './src/*.ts' },
      }),
      'src/env/index.ts': [
        "export * from './types.ts';",
        "export { readEnv as getEnv } from '#internal/env/reader.ts';",
        "export * as envHelpers from './helpers.ts';",
        'export const ENV_VERSION = 1;',
      ].join('\n'),
      'src/env/types.ts': "export type EnvTier = 'dev' | 'prod';\nexport interface EnvReader { get(k: string): string | undefined; }\n",
      'src/env/reader.ts': "export * from './index.ts';\nexport function readEnv(): string { return 'dev'; }\n",
      'src/env/helpers.ts': 'export const helper = true;\n',
      'dist/compiled.d.ts': 'export declare function compiledFn(): void;\nexport type CompiledType = string;\n',
    });

    try {
      const envSymbols = collectExportedSymbolsFromEntry(ts, dir, './src/env/index.ts');
      assert.ok(envSymbols.has('EnvTier'));
      assert.ok(envSymbols.has('EnvReader'));
      assert.ok(envSymbols.has('getEnv'));
      assert.ok(envSymbols.has('envHelpers'));
      assert.ok(envSymbols.has('ENV_VERSION'));

      const dtsSymbols = collectExportedSymbolsFromEntry(ts, dir, './dist/compiled.js');
      assert.ok(dtsSymbols.has('compiledFn'));
      assert.ok(dtsSymbols.has('CompiledType'));

      const missing = collectExportedSymbolsFromEntry(ts, dir, './src/missing.ts');
      assert.equal(missing.size, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
