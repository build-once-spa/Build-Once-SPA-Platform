import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { dispatchCliCommand } from '#create-app/cli';

const execFileAsync = promisify(execFile);

describe('dispatchCliCommand', () => {
  it('handles --help and --version without side effects', async () => {
    const helpRes = await dispatchCliCommand(['--help'], { cwd: process.cwd() });
    assert.equal(helpRes.ok, true);
    assert.match(helpRes.rawText ?? '', /Usage: create-build-once-spa/);

    const verRes = await dispatchCliCommand(['--version'], { cwd: process.cwd() });
    assert.equal(verRes.ok, true);
    assert.equal(verRes.rawText, '0.1.0');
  });

  it('supports --dry-run, disk write, and --check-sync drift detection', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'create-app-test-'));
    try {
      const targetDir = path.join(tmpRoot, 'my-react-app');

      const dryRes = await dispatchCliCommand(
        [targetDir, '--framework', 'react', '--dry-run', '--json'],
        { cwd: tmpRoot },
      );
      assert.equal(dryRes.ok, true);
      await assert.rejects(() => fs.stat(targetDir));

      const writeRes = await dispatchCliCommand(
        [targetDir, '--framework', 'react', '--json'],
        { cwd: tmpRoot },
      );
      assert.equal(writeRes.ok, true);

      const syncOk = await dispatchCliCommand(
        [targetDir, '--framework', 'react', '--check-sync', '--json'],
        { cwd: tmpRoot },
      );
      assert.equal(syncOk.ok, true);
      assert.equal(syncOk.exitCode, 0);

      await fs.writeFile(path.join(targetDir, 'README.md'), 'drifted\n', 'utf8');
      await fs.writeFile(path.join(targetDir, 'extra.txt'), 'extra\n', 'utf8');

      const syncDrift = await dispatchCliCommand(
        [targetDir, '--framework', 'react', '--check-sync'],
        { cwd: tmpRoot },
      );
      assert.equal(syncDrift.ok, false);
      assert.equal(syncDrift.exitCode, 1);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it('syncs and verifies all 3 living templates with --sync-templates', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'create-app-templates-'));
    try {
      const syncRes = await dispatchCliCommand(['--sync-templates', tmpRoot], { cwd: tmpRoot });
      assert.equal(syncRes.ok, true);

      const checkRes = await dispatchCliCommand(
        ['--sync-templates', '--check-sync', tmpRoot, '--json'],
        { cwd: tmpRoot },
      );
      assert.equal(checkRes.ok, true);
      assert.equal(checkRes.exitCode, 0);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it('supports TTY interactive fallback and fails closed in non-TTY', async () => {
    const nonTty = await dispatchCliCommand(['app-dir'], { cwd: process.cwd(), isTty: false });
    assert.equal(nonTty.ok, false);

    const ttyDry = await dispatchCliCommand(['app-dir', '--dry-run'], {
      cwd: process.cwd(),
      isTty: true,
      promptAnswer: async () => 'zero-dep',
    });
    assert.equal(ttyDry.ok, true);
    assert.match(ttyDry.rawText ?? '', /zero-dep\/tsc-esm/);
  });

  it('runs bin/cli.mjs end-to-end as a subprocess', async () => {
    const cliPath = fileURLToPath(new URL('../../bin/cli.mjs', import.meta.url));
    const { stdout } = await execFileAsync(process.execPath, [
      cliPath,
      '--dry-run',
      '--framework',
      'vue',
      'sub-vue',
    ]);
    assert.match(stdout, /\[dry-run\] Would write/);
    assert.match(stdout, /vue\/vite/);
  });
});
