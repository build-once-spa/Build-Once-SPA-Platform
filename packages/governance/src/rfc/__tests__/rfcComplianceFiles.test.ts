import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectComplianceFiles } from '../rfcComplianceFiles.ts';

describe('collectComplianceFiles', () => {
  it('filters explicit files by existence and walks directory in allFiles or non-git fallback mode', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-comp-files-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/a.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'dist/a.js'), '');

      assert.deepEqual(collectComplianceFiles({ rootDir: dir, files: ['src/a.ts', 'src/missing.ts'] }), ['src/a.ts']);
      assert.deepEqual(collectComplianceFiles({
        rootDir: dir,
        allFiles: true,
        skipDirs: ['dist'],
      }), ['src/a.ts']);
      assert.deepEqual(collectComplianceFiles({ rootDir: dir, skipDirs: ['dist'] }), ['src/a.ts']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('respects skipDirs in git diff mode', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-comp-git-'));
    try {
      execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir, stdio: 'ignore' });
      fs.writeFileSync(path.join(dir, 'README.md'), 'init\n');
      execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
      execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });

      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'base-context'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/b.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'base-context/reg.json'), '{}\n');
      execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
      execFileSync('git', ['commit', '-m', 'add files'], { cwd: dir, stdio: 'ignore' });

      assert.deepEqual(
        collectComplianceFiles({ rootDir: dir, baseRef: 'HEAD~1', skipDirs: ['base-context'] }),
        ['src/b.ts'],
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
