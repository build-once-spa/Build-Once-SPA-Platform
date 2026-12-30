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

describe('initController', () => {
  it('prints human-readable quickstart summary and returns 400 on missing root', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-init-cli-'));
    tempDirs.push(dir);

    const okRes = await dispatchGovernanceCli(['init', '--root', dir, '--dry-run'], { cwd: dir });
    assert.equal(okRes.ok, true);
    assert.match(okRes.rawText ?? '', /Dry run: would write/);

    const errRes = await dispatchGovernanceCli(['init', '--root', path.join(dir, 'missing')], { cwd: dir });
    assert.equal(errRes.ok, false);
    assert.equal(errRes.statusCode, 400);
  });
});
