import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { buildWorkspacePackageMap } from '#lint/encapsulation/specifierResolver.ts';
import {
  createSubpathLookupCache,
  getPackageSubpathIndex,
  lookupUniqueSubpathForSymbol,
} from '../subpathLookup.ts';

function writeFiles(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-subpath-lookup-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('subpathLookup', () => {
  it('resolves workspace + node_modules exports, caches per package, and identifies unique vs ambiguous symbols', () => {
    const dir = writeFiles({
      'package.json': JSON.stringify({ name: 'root', private: true }),
      'packages/contracts/package.json': JSON.stringify({
        name: '@scope/contracts',
        exports: {
          '.': { import: './src/index.ts' },
          './env': { '@openclient/source': './src/env/index.ts' },
          './logging': { '@openclient/source': './src/logging/index.ts' },
        },
      }),
      'packages/contracts/src/index.ts': "export * from './env/index.ts';\nexport * from './logging/index.ts';\nexport const ROOT_ONLY = 1;\n",
      'packages/contracts/src/env/index.ts': "export type EnvTier = 'dev';\nexport type SharedId = string;\n",
      'packages/contracts/src/logging/index.ts': 'export interface LoggerLike { info(m: string): void; }\nexport type SharedId = string;\n',
      'node_modules/@ext/lib/package.json': JSON.stringify({
        name: '@ext/lib',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './utils': { types: './dist/utils.d.ts', import: './dist/utils.js' },
        },
      }),
      'node_modules/@ext/lib/dist/index.d.ts': "export * from './utils.d.ts';\n",
      'node_modules/@ext/lib/dist/utils.d.ts': 'export declare function formatTag(v: string): string;\n',
      'src/consumer.ts': 'export const ok = 1;\n',
    });

    try {
      const ws = buildWorkspacePackageMap(dir);
      const cache = createSubpathLookupCache();
      const consumer = path.join(dir, 'src/consumer.ts');

      const contractsIdx = getPackageSubpathIndex(ts, '@scope/contracts', consumer, dir, ws, cache);
      assert.ok(contractsIdx);
      assert.equal(lookupUniqueSubpathForSymbol(contractsIdx, 'EnvTier'), '@scope/contracts/env');
      assert.equal(lookupUniqueSubpathForSymbol(contractsIdx, 'LoggerLike'), '@scope/contracts/logging');
      assert.equal(lookupUniqueSubpathForSymbol(contractsIdx, 'SharedId'), null);
      assert.equal(lookupUniqueSubpathForSymbol(contractsIdx, 'ROOT_ONLY'), null);

      const cachedAgain = getPackageSubpathIndex(ts, '@scope/contracts', consumer, dir, ws, cache);
      assert.equal(cachedAgain, contractsIdx);

      const extIdx = getPackageSubpathIndex(ts, '@ext/lib', consumer, dir, ws, cache);
      assert.ok(extIdx);
      assert.equal(lookupUniqueSubpathForSymbol(extIdx, 'formatTag'), '@ext/lib/utils');
      assert.equal(getPackageSubpathIndex(ts, '@missing/pkg', consumer, dir, ws, cache), null);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
