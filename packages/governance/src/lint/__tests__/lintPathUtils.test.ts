import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  collectTsFiles,
  findSourceDirectories,
  isAllowedLintFile,
  isTestFileName,
  matchesAnyFolder,
} from '../lintPathUtils.ts';

describe('lintPathUtils', () => {
  it('collects non-declaration TS files and discovers sourceRoots across packages and src', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-path-utils-'));
    try {
      fs.mkdirSync(path.join(dir, 'packages/a/src/core'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'packages/a/dist'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/a/src/core/mod.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'packages/a/src/core/mod.d.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'packages/a/dist/mod.ts'), 'export {};\n');

      const tsFiles = collectTsFiles(dir, new Set(['dist']));
      assert.equal(tsFiles.length, 1);
      assert.match(tsFiles[0] ?? '', /mod\.ts$/);

      const dirs = findSourceDirectories(dir, ['packages', 'missing'], new Set(['dist']), new Set());
      assert.deepEqual(dirs.map((d) => d.relDir), ['packages/a/src', 'packages/a/src/core']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('matches folders, allowlists, and test filenames accurately', () => {
    assert.equal(matchesAnyFolder('packages/ui/platform/env.ts', ['platform']), true);
    assert.equal(matchesAnyFolder('packages/ui/core/env.ts', ['platform']), false);
    assert.equal(isAllowedLintFile('src/core/safe.ts', new Set(['core/safe.ts'])), true);
    assert.equal(isAllowedLintFile('src/core/other.ts', new Set(['safe.ts'])), false);
    assert.equal(isTestFileName('mod.test.ts'), true);
    assert.equal(isTestFileName('mod.ts'), false);
  });
});
