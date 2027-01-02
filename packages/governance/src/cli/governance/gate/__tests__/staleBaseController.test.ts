import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterEach, describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('check-stale-base CLI controller', () => {
  it('returns 200 when HEAD matches base ref', async () => {
    const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stale-cli-'));
    tempDirs.push(repoDir);

    execFileSync('git', ['init', '-b', 'main'], { cwd: repoDir });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repoDir });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repoDir });
    fs.writeFileSync(path.join(repoDir, 'README.md'), 'hello\n', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: repoDir });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir });

    const res = await dispatchGovernanceCli([
      'check-stale-base',
      '--root',
      repoDir,
      '--base',
      'main',
      '--head',
      'HEAD',
    ]);
    assert.equal(res.statusCode, 200);
  });
});
