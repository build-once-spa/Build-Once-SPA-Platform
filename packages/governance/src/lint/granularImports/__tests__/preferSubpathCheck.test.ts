import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { buildWorkspacePackageMap } from '#lint/encapsulation/specifierResolver.ts';
import { checkPreferSubpathInFile } from '../preferSubpathCheck.ts';
import { createSubpathLookupCache } from '../subpathLookup.ts';

function writeFiles(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-prefer-subpath-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('checkPreferSubpathInFile', () => {
  it('flags root-barrel imports of uniquely exposed subpath symbols and allows narrowed or root-only imports', () => {
    const dir = writeFiles({
      'package.json': JSON.stringify({ name: 'root', private: true }),
      'packages/contracts/package.json': JSON.stringify({
        name: '@scope/contracts',
        exports: {
          '.': { import: './src/index.ts' },
          './events': { import: './src/events/index.ts' },
        },
      }),
      'packages/contracts/src/index.ts': "export * from './events/index.ts';\nexport const ROOT_VERSION = 1;\n",
      'packages/contracts/src/events/index.ts': 'export interface EventBus { emit(t: string): void; }\n',
      'src/app.ts': [
        "import type { EventBus as Bus } from '@scope/contracts';",
        "import { ROOT_VERSION } from '@scope/contracts';",
        "import type { EventBus } from '@scope/contracts/events';",
        "import { readFileSync } from 'node:fs';",
        'export type Use = Bus | EventBus;',
        'export const v = [ROOT_VERSION, readFileSync];',
      ].join('\n'),
    });

    try {
      const appAbs = path.join(dir, 'src/app.ts');
      const sf = ts.createSourceFile(appAbs, fs.readFileSync(appAbs, 'utf8'), ts.ScriptTarget.Latest, true);
      const hits = checkPreferSubpathInFile(
        ts,
        sf,
        'src/app.ts',
        appAbs,
        dir,
        buildWorkspacePackageMap(dir),
        createSubpathLookupCache(),
      );

      assert.equal(hits.length, 1);
      assert.ok(hits[0]?.includes('prefer-subpath-import') && hits[0]?.includes('@scope/contracts/events'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
