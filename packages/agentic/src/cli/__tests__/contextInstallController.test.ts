import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleContextInstallCommand } from '../contextInstallController.ts';

describe('agentic cli contextInstallController', () => {
  it('installs configured context files, checks drift, and cleans up stale targets', () => {
    const text = (v: string) => v;
    assert.equal(handleContextInstallCommand(process.cwd(), null, {
      check: false,
      dryRun: false,
      text,
    }).statusCode, 400);

    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-inst-'));
    try {
      fs.writeFileSync(path.join(root, 'src.md'), '# Core\n');
      fs.writeFileSync(path.join(root, 'stale.md'), 'old');
      const cfg = {
        homeDir: 'home',
        workspaceDir: 'ws',
        requiredSources: ['src.md'],
        files: [{ from: 'src.md', to: 'dest.md' }],
        directories: [],
        pointers: [],
        cleanupPaths: ['../stale.md'],
      };

      const checkDrift = handleContextInstallCommand(root, cfg, {
        check: true,
        dryRun: false,
        text,
      });
      assert.equal(checkDrift.statusCode, 422);

      const applied = handleContextInstallCommand(root, cfg, { check: false, dryRun: false, text });
      assert.equal(applied.statusCode, 200);
      assert.equal(fs.existsSync(path.join(root, 'ws/dest.md')), true);
      assert.equal(fs.existsSync(path.join(root, 'stale.md')), false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
