import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkSelfBarrelImportsInFile } from '../selfBarrelCheck.ts';

function writeFiles(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-self-barrel-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('checkSelfBarrelImportsInFile', () => {
  it('flags intra-slice self-barrel imports while preserving cross-feature barrels and unit tests', () => {
    const dir = writeFiles({
      'src/auth/index.ts': "export * from './session.ts';\nexport * from './sub/index.ts';\n",
      'src/auth/session.ts': "import { helper } from '.';\nimport { other } from '../logging/index.ts';\nexport const x = [helper, other];\n",
      'src/auth/sub/index.ts': "export * from './leaf.ts';\n",
      'src/auth/sub/leaf.ts': "import { helper } from '../index.ts';\nexport const leaf = helper;\n",
      'src/auth/__tests__/session.test.ts': "import { x } from '../index.ts';\nexport const t = x;\n",
      'src/logging/index.ts': 'export const other = 1;\n',
    });

    try {
      const scan = (rel: string): string[] => {
        const abs = path.join(dir, rel);
        const sf = ts.createSourceFile(abs, fs.readFileSync(abs, 'utf8'), ts.ScriptTarget.Latest, true);
        return checkSelfBarrelImportsInFile(ts, sf, rel, abs);
      };

      assert.equal(scan('src/auth/index.ts').length, 0);
      assert.equal(scan('src/auth/__tests__/session.test.ts').length, 0);

      const sessionHits = scan('src/auth/session.ts');
      assert.equal(sessionHits.length, 1);
      assert.ok(sessionHits[0]?.includes('no-self-barrel-import') && sessionHits[0]?.includes('"."'));

      const leafHits = scan('src/auth/sub/leaf.ts');
      assert.equal(leafHits.length, 1);
      assert.ok(leafHits[0]?.includes('../index.ts'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
