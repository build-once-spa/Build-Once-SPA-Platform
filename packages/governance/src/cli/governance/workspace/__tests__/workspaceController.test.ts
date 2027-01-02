import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('workspaceController', () => {
  it('rejects invalid subcommands and conflicting --check + --apply flags', async () => {
    const invalidSub = await dispatchGovernanceCli(['workspace', 'status']);
    assert.equal(invalidSub.ok, false);
    assert.equal(invalidSub.statusCode, 400);

    const conflict = await dispatchGovernanceCli(['workspace', 'sync', '--check', '--apply']);
    assert.equal(conflict.ok, false);
    assert.equal(conflict.statusCode, 400);
  });

  it('returns 422 on non-git root directory', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-ctrl-'));
    tempDirs.push(dir);
    const res = await dispatchGovernanceCli([
      'workspace',
      'sync',
      '--check',
      '--root',
      dir,
      '--compact',
    ]);
    assert.equal(res.ok, false);
    assert.equal(res.statusCode, 422);
    assert.match(res.rawText ?? '', /^FAIL workspace sync \(check\):/);
  });
});
