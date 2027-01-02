import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { resolveNewlyAddedTsFiles, resolveTargetTsFiles } from '../newFilesResolver.ts';

function git(dir: string, ...args: string[]): void {
  execFileSync('git', ['-C', dir, ...args], { stdio: 'ignore' });
}

describe('newFilesResolver', () => {
  it('resolves untracked and branch-added TS files while excluding pre-existing files', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-newfiles-'));
    try {
      fs.writeFileSync(path.join(tmp, 'existing.ts'), 'export const old = 1;\n');
      git(tmp, 'init', '-q');
      git(tmp, 'config', 'user.email', 'test@example.com');
      git(tmp, 'config', 'user.name', 'Test User');
      git(tmp, 'add', 'existing.ts');
      git(tmp, 'commit', '-q', '-m', 'base');
      git(tmp, 'branch', 'base-ref');

      fs.writeFileSync(path.join(tmp, 'added.ts'), 'export const added = 1;\n');
      git(tmp, 'add', 'added.ts');
      git(tmp, 'commit', '-q', '-m', 'add');
      fs.writeFileSync(path.join(tmp, 'untracked.ts'), 'export const u = 1;\n');

      const candidates = ['existing.ts', 'added.ts', 'untracked.ts'].map((f) => path.join(tmp, f));
      const detected = resolveNewlyAddedTsFiles(tmp, 'base-ref', candidates);
      assert.deepEqual(detected, [path.join(tmp, 'added.ts'), path.join(tmp, 'untracked.ts')].sort());

      assert.deepEqual(
        resolveTargetTsFiles(tmp, candidates, {
          scope: 'new-files',
          baseRef: 'base-ref',
          newFiles: ['existing.ts'],
        }),
        [path.join(tmp, 'existing.ts')],
      );
      assert.deepEqual(
        resolveTargetTsFiles(tmp, candidates, { scope: 'all', baseRef: 'base-ref' }),
        candidates.sort(),
      );
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
